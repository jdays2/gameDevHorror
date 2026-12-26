const fs = require("node:fs");
const assert = require("node:assert/strict");
const rows = name => fs.readFileSync("Docs/Validation/Task011/eye-c-" + name + ".csv", "utf8")
  .trim().split(/\r?\n/).map(line => line.split(","));
const poses = rows("sequence");
assert.equal(poses.length, 196 * 3);
for (let i = 0; i < poses.length; i += 3) {
  assert.deepEqual(poses[i+1].slice(2), poses[i+2].slice(2), "C/D pose " + i/3);
}
for (const name of ["beam","chase"]) {
  const [header,...data] = rows(name);
  const log = data.map(row => Object.fromEntries(header.map((key,i) => [key,row[i]])));
  assert.equal(log.length,250);
  let last;
  let backSteps = 0;
  for (const [i,row] of log.entries()) {
    assert.equal(+row.frame,i);
    assert.ok(Math.abs(+row.time - (i+1)/60) < .001);
    const index = Number(row.sprite.slice(5));
    const phase = index % 32;
    const fold = Math.floor(index/32);
    if (name === "beam") {
      assert.equal(+row.angle,270);
      assert.equal(row.beam,i >= 78 ? "True" : "False");
      if (last) {
        assert.ok(fold >= last.fold && fold-last.fold <= 1, "fold row "+i);
        if (row.state === "Retreating" && +row.x < last.x) {
          const stride = (last.phase-phase+32)%32;
          const expected = (last.x-row.x)*32*224/(144*.8);
          assert.ok(Math.abs(stride-expected)<1.01, "reverse step "+i+" / "+stride+" vs "+expected);
          backSteps++;
        }
      }
    }
    last = {phase,fold,x:+row.x};
  }
  if (name==="beam") {
    assert.ok(backSteps>55);
    assert.equal(last.fold,24);
    assert.equal(log.at(-1).eye,"False");
  } else {
    assert.ok(log.some(r=>r.state==="Attacking"));
    assert.equal(log.at(-1).state,"Sneaking");
  }
  console.log(name, log.length, "frames, reverse steps", backSteps);
}
