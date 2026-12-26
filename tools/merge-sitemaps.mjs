// Docusaurus 为每种语言单独生成站点地图。所有语言构建完成后再合并，保留原有子地图。
import fs from 'node:fs';
import path from 'node:path';
import xml from 'xml-js';
import {loadLocales, siteDir} from './i18n/locales.mjs';

const {targets} = loadLocales();
const output = path.join(siteDir, 'build', 'sitemap.xml');
const entries = new Map();

function readMap(file) {
  const doc = xml.xml2js(fs.readFileSync(file, 'utf8'), {compact: true});
  const urls = doc.urlset?.url;
  if (!urls) throw new Error(`站点地图为空或格式不正确：${file}`);
  for (const item of [urls].flat()) {
    const loc = item.loc?._text;
    if (!loc) throw new Error(`站点地图缺少 loc：${file}`);
    entries.set(loc, item);
  }
  return doc;
}

const root = readMap(output);
for (const {code} of targets) {
  readMap(path.join(siteDir, 'build', code, 'sitemap.xml'));
}
root.urlset.url = [...entries.values()];
fs.writeFileSync(output, xml.js2xml(root, {compact: true, spaces: 2}));
console.log(`[sitemap] 已合并 ${targets.length + 1} 种语言，共 ${entries.size} 个网址`);
