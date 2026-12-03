import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { webcrypto } from "node:crypto";
import ts from "typescript";
const source = ts.transpileModule(fs.readFileSync("src/lib/attribution.ts", "utf8"), {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const lib = {};
new Function("exports", source)(lib);
const storage = () => {const records=new Map(); return {getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)};};
test("landing campaign survives navigation, reload and a later campaign URL",()=>{
 const s=storage();
 const first=lib.firstTouch(s,"https://example.com/?utm_source=facebook&utm_medium=paid_social&utm_campaign=october");
 assert.deepEqual(first,{utm_source:"facebook",utm_medium:"paid_social",utm_campaign:"october"});
 assert.deepEqual(lib.firstTouch(s,"https://example.com/contact"),first);
 assert.deepEqual(lib.firstTouch(s,"https://example.com/contact?utm_source=other"),first);
});
test("direct first landing is not reattributed by a later internal link",()=>{
 const s=storage();
 assert.deepEqual(lib.firstTouch(s,"https://example.com/"),{});
 assert.deepEqual(lib.firstTouch(s,"https://example.com/contact?utm_source=later"),{});
});
test("only bounded campaign tags are retained, never arbitrary query data",()=>{
 const s=storage();
 const value=lib.firstTouch(s,"https://example.com/?email=private%40example.com&fbclid=identifier&utm_source=facebook&utm_medium="+ "x".repeat(201));
 assert.deepEqual(value,{utm_source:"facebook"});
 assert.equal(s.getItem(lib.ATTRIBUTION_KEY),'{"utm_source":"facebook"}');
 assert.deepEqual(lib.cleanAttribution({utm_source:["invalid"],utm_campaign:"bad\nvalue",email:"private"}),{});
});
test("unavailable or corrupt storage does not block current attribution",()=>{
 const broken={getItem(){throw Error("blocked");},setItem(){throw Error("blocked");}};
 assert.deepEqual(lib.firstTouch(broken,"https://example.com/?utm_source=facebook"),{utm_source:"facebook"});
 const s=storage();s.setItem(lib.ATTRIBUTION_KEY,"broken");
 assert.deepEqual(lib.firstTouch(s,"https://example.com/?utm_source=facebook"),{utm_source:"facebook"});
 assert.deepEqual(lib.firstTouch(s,"https://example.com/contact"),{utm_source:"facebook"});
});

test("opted-in conversion reports one minimal Lead without arbitrary URL data", async () => {
  const code = ts.transpileModule(fs.readFileSync("src/components/analytics/trackLeadEvent.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const tracking = {};
  const installed = [];
  const window = {
    navigator: { globalPrivacyControl: true },
    location: new URL("https://hilltophome.co/get-an-offer?fbclid=TestClickIdentifier&email=private@example.test#details"),
    crypto: webcrypto,
    sessionStorage: storage(),
    history: { replaceState: (_state, _title, url) => { window.location = url; } },
  };
  const document = { createElement: () => ({}), head: { appendChild: script => installed.push(script) } };
  new Function("exports", "window", "document", code)(tracking, window, document);
  assert.equal(tracking.isPaidMetaOffer("meta", "paid_social"), true);
  assert.equal(tracking.isPaidMetaOffer("meta", "organic"), false);
  const dataset = "1950117832640586";
  await tracking.trackLeadEvent(dataset, "isolated-receipt");
  assert.equal(installed.length, 0);
  window.navigator.globalPrivacyControl = false;
  await tracking.trackLeadEvent(dataset, "isolated-receipt");
  await tracking.trackLeadEvent(dataset, "isolated-receipt");
  assert.equal(installed.length, 1);
  assert.equal(window.location.href, "https://hilltophome.co/get-an-offer?fbclid=TestClickIdentifier");
  assert.deepEqual(window.fbq.queue.slice(0, 2), [["set", "autoConfig", false, dataset], ["init", dataset]]);
  assert.deepEqual(window.fbq.queue[2].slice(0, 4), ["trackSingle", dataset, "Lead", {}]);
  assert.match(window.fbq.queue[2][4].eventID, /^[0-9a-f]{64}$/);
  assert.equal(window.fbq.queue.length, 3);
});
