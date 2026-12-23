#!/usr/bin/env node
// [ENGINE-JSON-VIEW] 决策 JSON 带上引擎的完整回合快照 view（MatsuriView）：
//   盘面（人头/彩圈/演目槽）、资源、数值、赛程（目标赛/自选赛）、友人、合宿——PC 面板的单一数据源。
//   手机端从此按 view 渲染，不再自己算盘面（SO 只负责读内存出原始帧）。
const fs = require('fs');
const P = process.argv[2];
if (!P) throw new Error('usage: apply_engine_json_view.js <crates/matsuri-ai/src/output.rs>');
let s = fs.readFileSync(P, 'utf8');
if (s.includes('[ENGINE-JSON-VIEW]')) { console.log('already applied'); process.exit(0); }
const anchor = `                    "candidate_n": candidate_n,
                    "scenario_extra": extra,`;
const add = `                    "candidate_n": candidate_n,
                    // [ENGINE-JSON-VIEW] 完整回合快照（盘面/资源/赛程/友人/合宿）
                    "view": serde_json::to_value(&self.view).unwrap_or(serde_json::Value::Null),
                    "scenario_extra": extra,`;
// [B6] 上游 output.rs 已改走 envelope::DecisionEnvelope{...}.to_json()，旧 json! 锚点失效；
// 新锚点把 to_json() 结果绑定后插入顶层 view，语义与旧补丁一致。两锚点都不在则如实抛错。
const anchor2 = `                envelope::DecisionEnvelope {
                    turn: self.turn,
                    scenario: &self.scenario,
                    decision_kind: &record.kind,
                    action_index: record.action_index,
                    score,
                    candidate_scores: &scores,
                    candidate_descriptions: &descriptions,
                    candidate_n: i64::from(candidate_n),
                    scenario_extra: extra,
                }
                .to_json()`;
const add2 = `                {
                    // [ENGINE-JSON-VIEW] 完整回合快照（盘面/资源/赛程/友人/合宿）
                    let mut payload = envelope::DecisionEnvelope {
                        turn: self.turn,
                        scenario: &self.scenario,
                        decision_kind: &record.kind,
                        action_index: record.action_index,
                        score,
                        candidate_scores: &scores,
                        candidate_descriptions: &descriptions,
                        candidate_n: i64::from(candidate_n),
                        scenario_extra: extra,
                    }
                    .to_json();
                    if let Some(map) = payload.as_object_mut() {
                        map.insert(
                            "view".to_string(),
                            serde_json::to_value(&self.view).unwrap_or(serde_json::Value::Null),
                        );
                    }
                    payload
                }`;
if (s.includes(anchor)) { s = s.replace(anchor, add); }
else if (s.includes(anchor2)) { s = s.replace(anchor2, add2); }
else throw new Error('json anchor missing (old json! and envelope anchors both absent)');
fs.writeFileSync(P, s);
console.log('engine json view patch applied');