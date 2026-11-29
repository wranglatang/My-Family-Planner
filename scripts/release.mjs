// Run explicitly from a clean, current main branch to publish a new version.
import {execFileSync} from 'node:child_process';
const run=(cmd,args,options={})=>execFileSync(cmd,args,{stdio:'inherit',...options});
const read=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const bump=process.argv[2];
if(!['patch','minor','major'].includes(bump))throw new Error('Use npm run release -- patch (or minor / major).');
if(read('branch','--show-current')!=='main')throw new Error('Switch to main before releasing.');
if(read('status','--porcelain'))throw new Error('Commit or stash your changes before releasing.');
run('git',['fetch','origin','main','--tags']);
if(read('rev-parse','HEAD')!==read('rev-parse','origin/main'))throw new Error('Update main and push any outstanding commits before releasing.');
run('npm',['version',bump,'-m','chore(release): %s']);
const version=JSON.parse(execFileSync(process.execPath,['-p',"JSON.stringify(require('./package.json').version)"],{encoding:'utf8'}));
const tag='v'+version;
run('git',['push','--atomic','origin','HEAD:main',`refs/tags/${tag}`]);
console.log(`Release ${tag} queued. Watch: https://github.com/wranglatang/My-Family-Planner/actions`);
console.log('If the push failed, keep the local release commit/tag and retry the same atomic push; do not bump again.');
