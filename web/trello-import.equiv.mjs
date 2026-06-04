import { normalizeBoard, planImport, proposedKindForList } from '/Users/hlarsson/repos/ithaca/penelope/static/web/trello-import.js';

let pass=0, fail=0;
const ok=(c,m)=>{ if(c){pass++} else {fail++; console.log('FAIL:',m)} };

// realistic board (shape from tasking/src/trello.ts: lists{id,name}, cards{id,name,idList,desc,due,url})
const board = {
  id:'b1', name:'Team Roadmap',
  lists:[{id:'l1',name:'Backlog'},{id:'l2',name:'Doing'},{id:'l3',name:'Done'}],
  cards:[
    {id:'c1',name:'Add login',idList:'l1',desc:'OAuth',due:null,url:'http://t/c1'},
    {id:'c2',name:'Fix nav',idList:'l2',desc:'',due:'2026-06-10',url:'http://t/c2'},
    {id:'c3',name:'Ship dashboard',idList:'l3',desc:'done last week',url:'http://t/c3'},
    {id:'c4',name:'Orphan card',idList:'GONE',desc:'list deleted'},  // orphan
  ],
  members:[{id:'m1',username:'hallie',fullName:'Hallie L'}],
};

const nb = normalizeBoard(board);
// lossless: every card accounted for (placed or orphan)
const placed = nb.columns.reduce((n,col)=>n+col.cards.length,0);
ok(placed + nb.orphanCards.length === board.cards.length, `all cards accounted: ${placed}+${nb.orphanCards.length} vs ${board.cards.length}`);
ok(nb.orphanCards.length === 1 && nb.orphanCards[0].id==='c4', 'orphan surfaced, not dropped');
ok(nb.columns.length === 3, 'columns preserved in board order');
ok(nb.columns[0].name==='Backlog' && nb.columns[0].cards[0].title==='Add login', 'card placed in its column');
ok(nb.columns[1].cards[0].due==='2026-06-10', 'due preserved');
ok(nb.columns[0].cards[0].raw.desc==='OAuth', 'raw card kept (lossless)');
ok(nb.members.length===1, 'members carried');

// kind mapping
ok(proposedKindForList('Backlog')==='remainder', 'backlog->remainder');
ok(proposedKindForList('Done')==='shipped', 'done->shipped');
ok(proposedKindForList('Doing')==='story', 'doing->story');
ok(proposedKindForList('In Review')==='story', 'unknown->story default');

const plan = planImport(nb);
ok(plan.actions.length === 3, `plan covers 3 placed cards (orphans excluded from plan): ${plan.actions.length}`);
ok(plan.summary.remainder===1 && plan.summary.story===1 && plan.summary.shipped===1, `summary: ${JSON.stringify(plan.summary)}`);
ok(plan.actions[0].sourceCardId==='c1', 'action audits its source card');
ok(plan.orphanCount===1, 'plan reports orphan count');
ok(plan.boardName==='Team Roadmap', 'board name carried');

console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail?1:0);
