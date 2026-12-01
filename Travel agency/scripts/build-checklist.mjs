import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

// Launch with the Node binary returned by load_workspace_dependencies. Resolving
// from that binary's directory also works for a read-only installed skill.
const fromRuntime = createRequire(path.join(path.dirname(process.execPath), "resolve.cjs"));
const sheetName = "旅行社咨询清单";
const fontName = "Microsoft YaHei";

function requiredText(value, field, allowEmpty = false) {
  if (typeof value !== "string" || (!allowEmpty && !value.trim())) {
    throw new Error(field + " 应为" + (allowEmpty ? "文本。" : "非空文本。"));
  }
  if (value.length > 32767 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/u.test(value)) {
    throw new Error(field + " 超出 Excel 限制或含无效控制字符。");
  }
  return value.replace(/\r\n?/g, "\n");
}
function optionalSource(value, field) {
  return value == null ? "" : requiredText(value, field, true);
}
function validate(raw) {
  const title = requiredText(raw?.title, "title");
  const context = requiredText(raw.context, "context", true);
  if (!Array.isArray(raw.agencies) || !raw.agencies.length || !Array.isArray(raw.rows) || !raw.rows.length) {
    throw new Error("agencies 和 rows 都至少需要一项。");
  }
  const agencies = raw.agencies.map((a, i) => ({
    name: requiredText(a?.name, `agencies[${i}].name`),
    source: optionalSource(a.source, `agencies[${i}].source`),
  }));
  if (new Set(agencies.map(a => a.name.trim())).size !== agencies.length) {
    throw new Error("同表旅行社名称应可区分，请用各自的简称或全称。");
  }
  const rows = raw.rows.map((r, i) => {
    const where = `rows[${i}]`;
    if (!Array.isArray(r?.answers) || r.answers.length !== agencies.length ||
      (r.sources != null && (!Array.isArray(r.sources) || r.sources.length !== agencies.length))) {
      throw new Error(where + " 的 answers、已提供的 sources 应与旅行社列数和顺序一致。");
    }
    return {
      category: requiredText(r.category, where + ".category"),
      question: requiredText(r.question, where + ".question"),
      answers: r.answers.map((a, j) => requiredText(a, `${where}.answers[${j}]`, true)),
      sources: (r.sources ?? []).map((a, j) => optionalSource(a, `${where}.sources[${j}]`)),
    };
  });
  return { title, context, agencies, rows };
}

function columnLabel(oneBased) {
  let result = "";
  for (let n = oneBased; n > 0; n = Math.floor((n - 1) / 26)) {
    result = String.fromCharCode(65 + (n - 1) % 26) + result;
  }
  return result;
}
function estimateLines(str, widthPixels, fontSize = 10) {
  const capacity = Math.max(1, (widthPixels - 12) / (fontSize * 96 / 72));
  return str.split("\n").reduce((sum, part) => {
    let units = 0;
    for (const ch of part) units += /[\u0020-\u007e]/u.test(ch) ? 0.57 : 1.04;
    return sum + Math.max(1, Math.ceil(units / capacity));
  }, 0);
}
function layout(data) {
  const count = data.agencies.length;
  const headers = ["大类", "子项／请旅行社确认", ...data.agencies.map(a => a.name)];
  const answerWidth = Math.max(140, Math.min(390, Math.round(810 / Math.sqrt(count / 3) / 3)));
  const widths = [92, count === 1 ? 365 : 250, ...Array(count).fill(answerWidth)];
  const totalWidth = widths.reduce((a, b) => a + b, 0);
  const rowHeight = (cells, size) => {
    const n = Math.max(...cells.map((v, i) => estimateLines(v, widths[i], size)));
    return Math.max(22, Math.ceil(n * (size + 4.4) + 6));
  };
  const values = data.rows.map(r => [r.category, r.question, ...r.answers]);
  const heights = [Math.max(34, 6 + 23 * estimateLines(data.title, totalWidth, 17)),
    Math.max(23, 5 + 15 * estimateLines(data.context, totalWidth)), 5,
    Math.max(29, rowHeight(headers, 11)), ...values.map(v => rowHeight(v, 10))];
  const tallest = Math.max(...heights);
  const totalHeight = heights.reduce((a, b) => a + b, 0);
  // A3 in points. Reserve margins on both edges and allow for printer metrics.
  const short = 297 / 25.4 * 72 - 38, long = 420 / 25.4 * 72 - 38;
  const widthPt = totalWidth * 0.75;
  const portraitScale = Math.min(short / widthPt, long / totalHeight);
  const landscapeScale = Math.min(long / widthPt, short / totalHeight);
  if (tallest > 409) {
    throw new Error(`Excel 第 ${heights.indexOf(tallest) + 1} 行所需高度超过 409 磅。请缩短该行，用 sources 存放出处。`);
  }
  const scale = Math.max(portraitScale, landscapeScale);
  if (scale < 0.70) {
    console.warn(`A3 单页预计缩放至 ${Math.round(scale * 100)}%。建议压缩最长的答复，将出处移入 sources，并在打印预览中检查字号。`);
  }
  return { headers, widths, values, heights, orientation: portraitScale >= landscapeScale ? "portrait" : "landscape" };
}

// OOXML has a fixed element order. Modify only print/view metadata which
// the spreadsheet export does not currently persist consistently.
function setPrintAndFreeze(xmljs, sheetXml, bookXml, orientation, lastCol, lastRow) {
  const parse = str => xmljs.xml2js(str);
  const element = (name, attributes = {}, elements = []) => ({ type: "element", name, attributes, elements });
  const local = e => (e.name ?? "").split(":").at(-1);
  function make(parent, name, attrs = {}, children = []) {
    const prefix = parent.name.includes(":") ? parent.name.split(":")[0] + ":" : "";
    return element(prefix + name, attrs, children);
  }
  function put(parent, name, beforeNames, attrs, children = []) {
    parent.elements ??= [];
    let target = parent.elements.find(e => local(e) === name);
    if (target) {
      target.attributes = {...target.attributes, ...attrs};
      if (children.length) target.elements = children;
    } else {
      target = make(parent, name, attrs, children);
      const at = parent.elements.findIndex(e => beforeNames.includes(local(e)));
      parent.elements.splice(at < 0 ? parent.elements.length : at, 0, target);
    }
    return target;
  }
  const ws = parse(sheetXml), wb = parse(bookXml);
  const root = ws.elements.find(e => e.type === "element");
  const book = wb.elements.find(e => e.type === "element");
  const pr = put(root, "sheetPr", ["dimension","sheetViews","sheetFormatPr","cols","sheetData"], {});
  put(pr, "pageSetUpPr", [], {fitToPage:"1"});
  const view = root.elements.find(e => local(e) === "sheetViews").elements.find(e => local(e) === "sheetView");
  put(view, "pane", ["selection","pivotSelection","extLst"], {xSplit:"2", ySplit:"4", topLeftCell:"C5", activePane:"bottomRight", state:"frozen"});
  view.elements = view.elements.filter(e => local(e) !== "selection");
  put(view, "selection", ["pivotSelection","extLst"], {pane:"bottomRight", activeCell:"C5", sqref:"C5"});
  const following = ["headerFooter","rowBreaks","colBreaks","customProperties","cellWatches","ignoredErrors","smartTags","drawing","legacyDrawing","legacyDrawingHF","picture","oleObjects","controls","webPublishItems","tableParts","extLst"];
  put(root, "pageMargins", ["pageSetup",...following], {left:"0.22",right:"0.22",top:"0.22",bottom:"0.22",header:"0",footer:"0"});
  put(root, "pageSetup", following, {paperSize:"8", orientation, fitToWidth:"1", fitToHeight:"1"});
  const names = put(book, "definedNames", ["calcPr","oleSize","customWorkbookViews","pivotCaches","smartTagPr","smartTagTypes","webPublishing","fileRecoveryPr","webPublishObjects","extLst"], {});
  names.elements ??= [];
  names.elements.push(make(book, "definedName", {name:"_xlnm.Print_Area",localSheetId:"0"},
    [{type:"text",text:`'${sheetName}'!$A$1:$${lastCol}$${lastRow}`}]));
  return [xmljs.js2xml(ws), xmljs.js2xml(wb)];
}

async function run(inputPath, outputPath) {
  if (!inputPath || !outputPath || process.argv.length !== 4 || path.extname(outputPath).toLowerCase() !== ".xlsx") {
    throw new Error("用法：bundled-node scripts/build-checklist.mjs INPUT.json OUTPUT.xlsx");
  }
  const output = path.resolve(outputPath);
  if (await fs.lstat(output).then(() => true, e => { if (e.code === "ENOENT") return false; throw e; })) {
    throw new Error("输出文件已存在，请使用新的文件名：" + output);
  }
  const decoded = new TextDecoder("utf-8", {fatal:true}).decode(await fs.readFile(inputPath));
  const data = validate(JSON.parse(decoded));
  const {headers,widths,values,heights,orientation} = layout(data);
  const { Workbook, SpreadsheetFile } = await import(pathToFileURL(fromRuntime.resolve("@oai/artifact-tool")));
  const zipApi = fromRuntime("jszip"), xmljs = fromRuntime("xml-js");
  const book = Workbook.create(), sheet = book.worksheets.add(sheetName);
  const lastCol = columnLabel(widths.length), lastRow = data.rows.length + 4;
  const rangeRow = (i) => sheet.getRange(`A${i}:${lastCol}${i}`);
  const literal = s => s.startsWith("=") ? "'" + s : s;
  const grid = sheet.getRange(`A1:${lastCol}${lastRow}`);
  grid.format.font = {name:fontName, size:10, color:"#20363C"};
  grid.format.verticalAlignment = "center";
  grid.format.wrapText = true;
  sheet.showGridLines = false;
  sheet.tabColor = "#214D54";
  widths.forEach((w,i) => {sheet.getCell(0,i).format.columnWidthPx = w;});
  heights.forEach((h,i) => {sheet.getCell(i,0).format.rowHeight = h;});
  for (const [index, value] of [data.title,data.context].entries()) {
    rangeRow(index + 1).merge();
    sheet.getCell(index,0).values = [[literal(value)]];
  }
  rangeRow(1).format.font = {name:fontName, size:17,bold:true,color:"#214D54"};
  rangeRow(2).format.fill = "#E2F0ED";
  rangeRow(4).values = [headers.map(literal)];
  rangeRow(4).format.fill = "#214D54";
  rangeRow(4).format.font = {name:fontName,size:11,bold:true,color:"#FFFFFF"};
  sheet.getRange(`A5:${lastCol}${lastRow}`).values = values.map(row => row.map(literal));
  for (let i = 1; i < data.rows.length; i += 2) rangeRow(i + 5).format.fill = "#F2F6F6";
  sheet.getRange(`A5:A${lastRow}`).format.fill = "#E0EDEC";
  sheet.getRange(`A5:A${lastRow}`).format.font = {name:fontName,size:10,bold:true,color:"#214D54"};
  sheet.getRange(`A4:${lastCol}${lastRow}`).format.borders = {preset:"all",style:"thin",color:"#D4E1DE"};
  book.comments.setSelf({displayName:"资料来源"});
  const sourceNote = (r,c,source) => { if (source) book.comments.addThread({cell:sheet.getCell(r,c)}, source); };
  data.agencies.forEach((a,j) => sourceNote(3,j + 2,a.source));
  data.rows.forEach((r,i) => r.sources.forEach((s,j) => sourceNote(i + 4,j + 2,s)));
  const original = await SpreadsheetFile.exportXlsx(book);
  const scratch = await fs.mkdtemp(path.join(path.dirname(output), ".checklist-"));
  const interim = path.join(scratch, "base.xlsx");
  let zip;
  try {
    await original.save(interim);
    zip = await zipApi.loadAsync(await fs.readFile(interim));
  } finally {
    await fs.rm(interim, {force:true});
    await fs.rm(interim + ".inspect.ndjson", {force:true});
    await fs.rmdir(scratch);
  }
  const parts = ["xl/worksheets/sheet1.xml","xl/workbook.xml"];
  const [sheetXml,bookXml] = await Promise.all(parts.map(k => zip.file(k).async("string")));
  setPrintAndFreeze(xmljs,sheetXml,bookXml,orientation,lastCol,lastRow).forEach((s,i) => zip.file(parts[i],s));
  const bytes = await zip.generateAsync({type:"nodebuffer",compression:"DEFLATE"});
  const handle = await fs.open(output, "wx");
  try {
    await handle.writeFile(bytes);
  } catch (error) {
    await handle.close();
    await fs.unlink(output);
    throw error;
  }
  await handle.close();
  console.log(`已生成 ${output}（${data.agencies.length} 家，${data.rows.length} 项，A3 单页）。`);
}

run(...process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
