import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, mkdirSync, chmodSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {openStore} from './store.js';

const permissionChecksUnavailable = process.platform === 'win32' || process.getuid?.() === 0;
function temporary(t) {
  const directory=mkdtempSync(join(tmpdir(),'family-permissions-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  return directory;
}

test('a non-writable appdata directory explains the Unraid user mismatch', {skip:permissionChecksUnavailable}, t=>{
  const parent=temporary(t), directory=join(parent,'appdata');
  mkdirSync(directory,{mode:0o500});
  assert.throws(()=>openStore(join(directory,'family.db'),false), error=>{
    assert.equal(error.code,'FAMILY_STORAGE_ERROR');
    assert.match(error.message,/--user=99:100/);
    assert.match(error.message,/UID \d+ \/ GID \d+/);
    assert.match(error.message,/read-write/);
    return true;
  });
  assert.deepEqual(readdirSync(directory),[]);
});

test('a read-only existing database fails clearly without changing stored family data', {skip:permissionChecksUnavailable}, t=>{
  const directory=temporary(t), path=join(directory,'family.db');
  const store=openStore(path,false);
  store.put('notes',{title:'Keep our note',text:'Do not reset this database.'});
  store.db.close();
  const original=readFileSync(path);
  chmodSync(path,0o400);
  assert.throws(()=>openStore(path,false),{code:'FAMILY_STORAGE_ERROR'});
  assert.deepEqual(readFileSync(path),original);
  assert.ok(!readdirSync(directory).some(name=>name.startsWith('.my-family-write-check-')));
  chmodSync(path,0o600);
  const reopened=openStore(path,false);
  assert.equal(reopened.all('notes')[0].title,'Keep our note');
  reopened.db.close();
});

test('the production entry point logs a useful storage error and exits unsuccessfully', {skip:permissionChecksUnavailable}, t=>{
  const directory=temporary(t);
  chmodSync(directory,0o500);
  const result=spawnSync(process.execPath,['server/index.js'],{encoding:'utf8',env:{...process.env,DATA_DIR:directory,SEED_DEMO:'false'}});
  assert.equal(result.status,1);
  assert.match(result.stderr,/My Family cannot open its database/);
  assert.match(result.stderr,/Advanced View/);
  assert.doesNotMatch(result.stderr,/at openStore/);
});
