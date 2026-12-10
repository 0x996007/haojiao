import assert from 'node:assert/strict';
import test from 'node:test';
import { imageUrl } from '../src/data/image-url';
import { livePollAllowed, livePollInterval, LIVE_POLL_MS, intersectsViewport } from '../src/data/live-poll-policy';
import { adaptDirectory, adaptFullSchedule } from '../server/upstream/live-list';
import { scheduleQuerySchema } from '../src/data/contracts';
import { scoreText } from '../src/data/domain';

test('真实 CDN 路径安全规范化，其他来源和缺失值保持空',()=>{
  const path='/cms/20240516/1715851165670.png';
  assert.equal(imageUrl(path),'https://files.haojiao.cc'+path);
  assert.equal(imageUrl('https://files.haojiao.cc'+path),imageUrl(path));
  for(const bad of [null,'','//files.haojiao.cc'+path,'https://example.org'+path,
    'https://files.haojiao.cc@elsewhere.example'+path,'/cms/../wiki/map.png','/cms/%2e%2e/x.png',
    '/cms/token.png?token=x','/cms/file.svg','/cms/x.png#y']){
    assert.equal(imageUrl(bad),null);
  }
});
test('目录与比赛卡片保留上游资源，状态更新后的比分继续服从防剧透',()=>{
  const at='2026-12-10T00:00:00Z';
  const icon='/cms/20240516/1715851165670.png';
  const dir=adaptDirectory('team',{code:200,data:{count:1,list:[{team_id:'T',team_name:'Team',icon}]}},1,12,at);
  assert.equal(dir.items[0].iconUrl,imageUrl(icon));
  const payload={code:200,data:{count:1,list:[{
    unique_id:'M',game_id:'G',match_start_time:Date.parse(at),match_status:2,match_num_type:3,level:'A',
    is_can_view:true,tournament_info:{tournament_id:'E',display_name:'赛事'},
    versus_info:{main_camp:[{participant_id:'T',name_main:'Team',name_short:'T',icon}],
      guest_camp:null,main_score:'1',guest_score:'0'},
  }]}};
  const match=adaptFullSchedule(payload,scheduleQuerySchema.parse({}),at).items[0];
  assert.equal(match.home?.iconUrl,imageUrl(icon));
  assert.equal(scoreText(match,false),'1 : 0');
  assert.equal(scoreText({...match,status:'completed',homeScore:2},true),'•• : ••');
});
test('仅可见进行中比赛有轮询间隔，离屏、后台、结束和失败停止',()=>{
  assert.equal(livePollAllowed(true,undefined,true),true);
  assert.equal(livePollInterval(true,undefined,false),false);
  assert.equal(livePollInterval(true,2,false),LIVE_POLL_MS);
  assert.equal(livePollInterval(false,2,false),false);
  assert.equal(livePollInterval(true,2,true),false);
  for(const status of [null,1,3,4,5])assert.equal(livePollAllowed(true,status,true),false);
  assert.equal(intersectsViewport(40,10,50,100),false);
  assert.equal(intersectsViewport(49,10,50,100),true);
  assert.equal(intersectsViewport(150,10,50,100),false);
  assert.equal(intersectsViewport(0,10,0,0),false);
});
