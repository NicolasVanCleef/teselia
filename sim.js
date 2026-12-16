const fs=require('fs');
for (const f of ['data','rules','mapgen','ai']) eval(fs.readFileSync(__dirname+'/src/'+f+'.js','utf8'));
const TS=globalThis.TS;
const tribes=TS.TRIBES.map(t=>t.id);
const sizes=Object.keys(TS.MAP_SIZES), types=Object.keys(TS.MAP_TYPES);
let totals={games:0,errors:0};
const t0=Date.now();
const N=+process.argv[2]||12;
for(let g=0;g<N;g++){
  const k=2+(g%5);
  const players=[];for(let i=0;i<k;i++)players.push({tribe:tribes[(g+i)%6],human:false,diff:['easy','normal','hard','crazy'][(g+i)%4]});
  const st=TS.newGame({size:sizes[g%4],type:types[g%4],players,mode:g%2?'domination':'perfection',seed:1000+g});
  try{
    let steps=0;
    while(!st.over && st.turn<=60 && steps<5000){TS.aiRunTurn(st);TS.endTurn(st);st.events=[];steps++;}
    const sc=st.players.map((p,i)=>p.tribe.slice(0,3)+':'+(p.alive?'':'x')+TS.citiesOf(st,i).length+'c/'+TS.unitsOf(st,i).length+'u/'+Object.keys(p.techs).length+'t/'+p.relics.length+'r/'+TS.score(st,i));
    console.log(`g${g} ${sizes[g%4]} ${types[g%4]} ${st.mode} turn=${st.turn} over=${st.over} win=${st.winner} | ${sc.join(' ')}`);
  }catch(e){totals.errors++;console.log('ERROR g'+g, e.stack.split('\n').slice(0,4).join('\n'));}
  totals.games++;
}
console.log(totals,'ms',Date.now()-t0);
