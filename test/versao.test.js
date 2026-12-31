const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

test("versão do pacote, lockfile, painel e changelog são consistentes", () => {
    const pkg = JSON.parse(fs.readFileSync("package.json","utf8"));
    const lock = JSON.parse(fs.readFileSync("package-lock.json","utf8"));
    assert.match(pkg.version,/^\d+\.\d+\.\d+$/);
    assert.equal(lock.version,pkg.version);
    assert.equal(lock.packages[""].version,pkg.version);
    const html = fs.readFileSync("public/index.html","utf8");
    assert.ok(html.includes("v"+pkg.version),"Atualize a versão exibida no painel.");
    const header = html.match(/<header\b[\s\S]*?<\/header>/)?.[0] || "";
    const versoes = header.match(/\bv\d+\.\d+(?:\.\d+)?\b/g) || [];
    assert.deepEqual(versoes, ["v" + pkg.version], "O cabeçalho deve exibir uma única versão atual.");
    const changelog = fs.readFileSync("CHANGELOG.md","utf8");
    assert.ok(changelog.includes("## ["+pkg.version+"]"),"Registre a versão corrente no CHANGELOG.md.");
});
