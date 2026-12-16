// 神話寶箱走實際購買、開箱、餵食與重載流程；使用 harness 的隔離存檔。
test('神話：2000金幣門檻、獨立收藏、海滿與第六隻處理', async () => {
  const poor=await boot({state:base(coinLog(1999))});await poor.dismiss();await poor.tab('shop');
  ok(poor.$('[data-act=buychest][data-v=c5]').disabled,'1999 金幣不能購買');const before=poor.coins();poor.ev("buyChest('c5')");eq(poor.coins(),before,'直接呼叫也不能透支');poor.check('神話金幣不足');poor.destroy();
  const ids=['clown','clown','clown','clown','clown','star','star','star','star','star','hermit','hermit',...Array(5).fill('mythic-clown')];
  const I=await boot({state:base(coinLog(2000),...drops(ids)),width:393});await I.dismiss();await I.tab('shop');
  await I.click('[data-act=chestpool][data-v=c5]');eq(I.$$('.cpool button').length,1,'神話寶箱明列唯一生物');ok(I.has('神話小丑魚'),'商店顯示名稱');
  await I.click('[data-act=buychest][data-v=c5]');eq(I.coins(),0,'剛好扣 2000');await I.click('[data-act=openchest]');
  ok(I.$('#modal').innerText.includes('神話小丑魚'),'開箱結果正確');ok(I.$('#modal').innerText.includes('大海已滿'),'海滿提示留在收藏');ok(I.$('#modal canvas[data-mythic-stage="1"]'),'開箱用幼體動畫');
  await I.click('#modal [data-act=close]');eq(I.$$('#modal [data-act=releasepick]').length,6,'第六隻照常要求選擇');
  const latest=I.S.logs.filter(l=>l.drop==='mythic-clown').slice(-1)[0];await I.click(`[data-act=releasepick][data-v="${latest.id}"]`);
  eq(I.ev("pets('mythic-clown').length"),5,'神話只留下五隻');eq(I.ev("pets('clown').length"),5,'普通小丑魚獨立保留');eq(I.ev('tankResidents().length'),12,'展示仍為12隻');
  const J=await I.reload();await J.dismiss();eq(J.coins(),0,'重開保留支出');eq(J.ev("pets('mythic-clown').length"),5,'重開保留神話個體');J.check('神話重開');J.destroy();I.destroy();
});

test('神話：三階段12秒循環、夕陽鎏金、白條與普通小丑魚不變',async()=>{
 const I=await boot({state:base(...drops(['mythic-clown','clown']))});await I.dismiss();
 const result=I.ev(`(()=>{const result={fixed:true,loops:true,animated:true,sunset:false,normal:true,reduced:false};for(const stage of [1,2,3]){const rows=stage===1?JUV.clown:CR.clown.px,normal=stageCanvas(CR.clown,stage).toDataURL(),a=mythicClownCanvas(stage,0).toDataURL();result.loops=result.loops&&a===mythicClownCanvas(stage,12000).toDataURL();result.animated=result.animated&&a!==mythicClownCanvas(stage,4000).toDataURL();for(const time of [0,3000,7000]){const cv=mythicClownCanvas(stage,time),data=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;rows.forEach((row,y)=>[...row].forEach((ch,x)=>{const i=(y*cv.width+x)*4;if(ch==='.')result.fixed=result.fixed&&data[i+3]===0;else{result.fixed=result.fixed&&data[i+3]===255;if(ch!=='o'){const color='#'+[0,1,2].map(j=>data[i+j].toString(16).padStart(2,'0')).join('');result.fixed=result.fixed&&color===PAL[ch];}}}));}result.normal=result.normal&&stageCanvas(CR.clown,stage).toDataURL()===normal;}result.sunset=stageName(CR[MYTHIC_CLOWN],3)==='夕陽鎏金'&&mythicClownCanvas(3,0).toDataURL()!==mythicClownCanvas(2,0).toDataURL();Object.defineProperty(mythicMotion,'matches',{value:true,configurable:true});result.reduced=mythicClownCanvas(3,0).toDataURL()===mythicClownCanvas(3,5000).toDataURL();delete mythicMotion.matches;return result})()`);
 for(const [key,value]of Object.entries(result))ok(value,'神話像素與動畫：'+key);
 for(const width of [393,1100]){I.frame.style.width=width+'px';await I.tab('tank');ok(I.ev("TANK.fish.some(f=>f.c.id===MYTHIC_CLOWN)"),'海中有神話魚');I.check('神話大海');await I.click('[data-act=tankview][data-v=dex]');ok(I.has('神話'),'圖鑑第六類');ok(I.$('[data-mythic-stage="1"]'),'已解鎖魚使用動態圖');ok(I.doc.documentElement.scrollWidth<=I.win.innerWidth,'圖鑑不橫向溢出');}
 I.destroy();
});

test('神話：實際餵食跨越10與30、圖鑑名稱與成長存檔',async()=>{
 const I=await boot({state:{...base(...drops(['mythic-clown']),coinLog(0)),tossed:30},width:393});await I.dismiss();await I.tab('tank');
 for(const fed of [9,29]){I.ev(`S.fed={'dr0mythic-clown':${fed}};save();tankStart();TANK.fish=TANK.fish.filter(f=>f.key==='dr0mythic-clown');const f=TANK.fish[0];TANK.food=[{x:f.x+f.w/2,y:f.y+f.h/2,vy:0,age:0}]`);await new Promise(r=>setTimeout(r,180));eq(I.ev("fedOf('dr0mythic-clown')"),fed+1,'吃到一顆');eq(I.ev("TANK.fish[0].st"),fed===9?2:3,'外觀隨成長更新');}
 await I.click('[data-act=tankview][data-v=dex]');await I.click('[data-act=fact][data-v=mythic-clown]');ok(I.$('#sheet').innerText.includes('夕陽鎏金'),'特殊型態名稱');eq(I.$$('#sheet canvas[data-mythic-stage]').length,4,'主圖與三階段都顯示');I.check('神話圖鑑');
 const J=await I.reload();await J.dismiss();eq(J.ev("fedOf('dr0mythic-clown')"),30,'重開保留吃滿30顆');eq(J.ev("seenStage(MYTHIC_CLOWN)"),3,'圖鑑進度保留');J.check('神話成長保存');J.destroy();I.destroy();
});
