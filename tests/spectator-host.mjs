import assert from 'node:assert/strict';
import G from '../engine.js';
import {newRoom,apply,view} from '../supabase/functions/heavy13-rooms/room.mjs';
const host='a'.repeat(64), guest='b'.repeat(64), waiting='c'.repeat(64);
let room, revision;
const state=who=>view(G,room,room.seats.findIndex(p=>p.identity===who)<0?null:room.seats.findIndex(p=>p.identity===who),revision,who);
const act=(who,action,extra={})=>{const s=state(who);if(apply(G,room,who,{action,revision,round:s.round,phase:s.phase,matchRevision:s.matchRevision,...extra},revision))room.gameRevision=++revision;return state(who);};
room=newRoom('방장',host,2);revision=1;
act(guest,'join',{name:'참가자'});act(waiting,'join',{name:'대기자'});
assert.throws(()=>act(guest,'spectate'),/방장만/);
act(host,'spectate');
assert.equal(room.closed,false);assert.equal(state(host).isHost,true);
assert.equal(state(host).spectator,true);assert.deepEqual(state(host).players.map(p=>p.name),['참가자','대기자']);
assert.deepEqual(state(guest).spectators,['방장']);
act(host,'spectate');assert.equal(room.spectators.length,1);
act(host,'resize',{capacity:3});act(host,'start');
assert(!('hand' in state(host)));assert(!('mine' in state(host)));
assert.equal(state(host).players.length,3);
assert.throws(()=>act(host,'submit',{value:0,color:'red'}),/플레이어만/);
act(host,'restart');assert.equal(state(host).isHost,true);
act(host,'kick',{target:waiting.slice(0,24)});
act(guest,'leave');assert.equal(room.closed,false);
act(host,'leave');assert.equal(room.closed,true);
// Solo owner can step through a complete AI game from the spectator seat.
room=newRoom('진행자',host,2);revision=1;
act(host,'spectate');act(host,'start');
let steps=0;
while(state(host).phase!=='finished' && steps++<100){
  assert(['chips','cards','roundEnd'].includes(state(host).phase),state(host).phase);
  act(host,'advance');
}
assert.equal(state(host).phase,'finished');act(host,'rematch');
assert.equal(state(host).phase,'chips');
act(guest,'join',{name:'관전자'});act(host,'leave');
assert.equal(state(guest).isHost,true);assert.equal(room.closed,false);
act(guest,'restart');act(guest,'leave');assert.equal(room.closed,true);
// Midgame conversion preserves the seat's cards and submitted choice.
room=newRoom('방장',host,2);revision=1;
act(guest,'join',{name:'친구'});act(host,'start');
const id=state(host).id, hand=[...room.game.players[id].hand];
act(host,'submit',{value:hand[0],color:'red'});
const pending={...room.pending[id]};act(host,'spectate');
assert.deepEqual(room.game.players[id].hand,hand);assert.deepEqual(room.pending[id],pending);
assert.equal(room.seats[id].autoplay,true);assert.equal(state(host).isHost,true);
act(host,'leave');assert.equal(state(guest).isHost,true);
act(guest,'leave');assert.equal(room.closed,true);
console.log('PASS: lobby/queue, permissions, no hidden hand, restart, kick, owner transfer, full AI game, midgame continuity');
