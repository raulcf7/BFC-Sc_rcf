# Opta Qualifier Audit

- Generated at: `2026-05-25T17:15:42.921036+00:00`
- Total events: `44471`
- Root: `C:\Users\WowinX\Desktop\BFC-Sc_rcf\scripts\scraping\data\EventingData`
- League: `Bundesliga`
- Season: `2025-2026`
- Files scanned: `25`

## Mapping Decisions Applied After Audit

- `line_breaking_passes`: mapped from successful `Pass` events with `Through Ball` or `Put Through`.
- `ball_losses`: mapped from unsuccessful `Pass` and `Take On` events plus explicit loss events.
- `losses_own_half`: same loss definition, restricted to event `x < 50`.
- `dangerous_dribble_success_pct`: mapped from `Take On` events where `x >= 66.7`.
- `forward_pass_accuracy`: mapped from `Pass End X > start x + 5`.
- `progressive_pass_accuracy`: mapped from `Pass End X - start x >= 15`.
- `offensive_duels_won_pct`: mapped from duel-like events carrying Opta `Offensive`.
- `one_v_one_defensive_duels_won_pct`: mapped from defensive `Tackle` / `Challenge`; Opta `1 on 1` remains excluded because it appears on shot/keeper events.
- `short_medium_pass_accuracy`: mapped from strict short open-play `Pass` events with `Length < 15`, excluding `Long Ball`, `Cross`, `Corner Taken`, `Free Kick Taken`, `Throw-in`, and `Goal Kick`.
- `quick_recoveries_after_loss`: mapped from `Ball Recovery` by the same team within 5 seconds after that team lost the ball.
- `back_passes_received_from_goalkeeper`: mapped as completed passes received by the goalkeeper. The goalkeeper is identified with `Team Set Up` qualifier 30 plus `Team Player Formation` qualifier 131 where position is `1`; receipt is inferred when the next same-team on-ball event is by that goalkeeper.
- `defensive_pressures`: mapped as a defensive action proxy from `Tackle` / `Challenge` with `Defensive` qualifier plus `Foul` with `Attempted Tackle`; no dedicated pressure event is exposed in current EventingData.
- `progressive_carries_success_pct`: mapped as a reconstructed sequence metric. Start points come from inferred pass receptions using `Pass End X/Y` or controlled `Ball Touch` / `Take On` / `Ball Recovery` / `Interception`; terminal actions are the next same-player on-ball event. Progressive requires `end_x - start_x >= 15`, minimum 5m movement, and a 0.5s-15s window. Failed terminals are explicit losses plus unsuccessful `Pass`, `Take On`, and `Ball Touch`.
- `accelerations`: mapped as `BFC acceleration proxy v0`, a ball-carry burst estimate from EventingData rather than official tracking acceleration. It counts reconstructed same-player carries with distance >= 10m, forward gain >= 10m, duration <= 5s, and estimated speed >= 3m/s after converting Opta 0-100 coordinates to a 105m x 68m pitch.
- `throw_in_vaep_to_box`: mapped as `BFC throw-in box value proxy v0`, summing `BFC xG v0` from non-penalty, non-own-goal same-team shots within 10 seconds and 5 same-team events after a successful `Throw-in` pass ending in the opposition box. It is not official VAEP.
- `xg`: mapped as `BFC xG v0`, a pre-shot estimate because official Opta `Shot Xg` is absent in this EventingData sample. Inputs are shot `x/y`, distance, angle, body part, `Big Chance`, `1 on 1`, assisted/corner/out-of-box context, and related-pass `Cross` / `Through Ball`. Post-shot fields such as `Goal Mouth`, goalkeeper coordinates, and blocked-shot coordinates are intentionally excluded.
- `xg_differential`: mapped as `goals - xg`, using `BFC xG v0`.
- `xg_per_shot`: mapped as `xg / (shots_on_target + misses + shots_post)`, using `BFC xG v0`.
- `goals_prevented`: mapped as `BFC xGoT v0 - non_penalty_goals_conceded` because official Opta xGoT is absent in this EventingData sample. Inputs include non-penalty `Attempt Saved` / `Goal`, pre-shot BFC xG inputs, and post-shot `Goal Mouth Y/Z`; `Penalty` and `Own Goal` are excluded.
- `xA`: mapped as `BFC xA v0`, summing `BFC xG v0` from non-penalty, non-own-goal shots whose closest valid related same-team `Pass` belongs to the player. When multiple related passes are present, only the closest valid pass receives xA.

## KPI Candidate Qualifiers

| Candidate | Count | Matched qualifiers | Event types |
|---|---:|---|---|
| `xg` | 0 | - | - |
| `xg_carry` | 0 | - | - |
| `shot_chain_links` | 10995 | Related Event ID, 2nd Related Event ID, Opposite Related Event ID | Out: 2620, Aerial: 1338, Foul: 1139, Tackle: 769, Take On: 676, Attempt Saved: 548, Corner Awarded: 514, Pass: 508, Injury Clearance: 428, Dispossessed: 383, Save: 312, End Delay: 295, Challenge: 289, Player Off: 231, Player On: 231, Miss: 184, Start Delay: 146, Deleted Event: 125, Clearance: 74, Card: 69, Goal: 57, Punch: 20, Claim: 17, Post: 12, Penalty Faced: 5, Chance Missed: 3, Unknown (84): 2 |
| `crosses` | 846 | Cross | Pass: 837, Deleted Event: 6, Offside Pass: 3 |
| `assists` | 1592 | Assist, Intentional Assist, Assisted, 2nd Assist, 2nd Assisted | Pass: 766, Attempt Saved: 370, Miss: 303, Goal: 100, Deleted Event: 23, Post: 20, Chance Missed: 6, Unknown (84): 4 |
| `line_breaking_passes` | 67 | Through Ball | Pass: 67 |
| `forward_progression_inputs` | 82829 | Pass End X, Pass End Y, Length | Pass: 78429, Clearance: 3669, Deleted Event: 521, Offside Pass: 150, Punch: 60 |
| `keeper_back_pass_context` | 15 | Own Player, GK Start | Attempt Saved: 8, Save: 5, Pass: 2 |
| `one_v_one_context` | 15 | 1 on 1 | Attempt Saved: 7, Goal: 4, Miss: 3, Post: 1 |
| `goalkeeper_goalmouth_context` | 1038 | GK X Coordinate, GK Y Coordinate | Miss: 476, Attempt Saved: 362, Goal: 144, Post: 30, Deleted Event: 22, Unknown (84): 4 |

## Event Types

| Event type | Count |
|---|---:|
| Pass | 26143 |
| Out | 2620 |
| Ball Recovery | 2067 |
| Ball Touch | 1754 |
| Aerial | 1338 |
| Clearance | 1280 |
| Foul | 1070 |
| Deleted Event | 902 |
| Take On | 773 |
| Tackle | 769 |
| Unknown (83) | 611 |
| Corner Awarded | 514 |
| Interception | 456 |
| Injury Clearance | 428 |
| Dispossessed | 383 |
| Attempt Saved | 320 |
| Save | 317 |
| Challenge | 289 |
| Keeper Pick-up | 288 |
| Miss | 238 |
| Player Off | 231 |
| Player On | 231 |
| End | 150 |
| Start Delay | 149 |
| End Delay | 149 |
| Card | 116 |
| Start | 100 |
| Formation Change | 81 |
| Offside Pass | 75 |
| Offside Provoked | 75 |
| Goal | 72 |
| Unknown (80) | 68 |
| Referee Drop Ball | 66 |
| Team Set Up | 50 |
| Offside | 50 |
| Collection End | 50 |
| Shield Ball Opp | 34 |
| Error | 33 |
| Claim | 28 |
| Keeper Sweeper | 26 |
| Punch | 20 |
| Post | 15 |
| Unknown (81) | 10 |
| Foul Throw-in | 10 |
| Penalty Faced | 5 |
| Chance Missed | 4 |
| Good Skill | 4 |
| Smother | 4 |
| Contentious Referee Decision | 3 |
| Unknown (84) | 2 |

## Top 60 Qualifiers

| Qualifier | IDs | Count | Event types | Example value |
|---|---|---:|---|---|
| Zone | 56 | 39631 | Pass: 26143, Out: 2620, Ball Touch: 1754, Aerial: 1338, Clearance: 1280, Foul: 1070, Take On: 773, Tackle: 769, Deleted Event: 668, Corner Awarded: 514, Interception: 456, Injury Clearance: 428, Dispossessed: 383, Attempt Saved: 320, Save: 317, Challenge: 289, Miss: 238, Offside Pass: 75, Goal: 72, Shield Ball Opp: 34, Claim: 28, Keeper Sweeper: 26, Post: 15, Foul Throw-in: 10, Penalty Faced: 5, Chance Missed: 4, Unknown (84): 2 | Back |
| Pass End X | 140 | 27635 | Pass: 26143, Clearance: 1223, Deleted Event: 174, Offside Pass: 75, Punch: 20 | 37.5 |
| Pass End Y | 141 | 27635 | Pass: 26143, Clearance: 1223, Deleted Event: 174, Offside Pass: 75, Punch: 20 | 50.7 |
| Angle | 213 | 27559 | Pass: 26143, Clearance: 1223, Deleted Event: 173, Punch: 20 | 3.08 |
| Length | 212 | 27559 | Pass: 26143, Clearance: 1223, Deleted Event: 173, Punch: 20 | 12.8 |
| Opposite Related Event ID | 233 | 9730 | Out: 2620, Aerial: 1338, Foul: 1070, Tackle: 769, Take On: 676, Corner Awarded: 514, Pass: 508, Injury Clearance: 428, Dispossessed: 383, Attempt Saved: 312, Save: 312, Challenge: 289, Start Delay: 146, End Delay: 146, Deleted Event: 102, Clearance: 74, Punch: 20, Claim: 17, Penalty Faced: 5, Miss: 1 | 20 |
| Long Ball | 1 | 3083 | Pass: 3052, Offside Pass: 21, Deleted Event: 10 | - |
| Offensive | 286 | 2926 | Aerial: 669, Take On: 659, Foul: 535, Pass: 468, Dispossessed: 329, Deleted Event: 115, Tackle: 105, Challenge: 46 | - |
| Defensive | 285 | 2810 | Aerial: 669, Tackle: 664, Foul: 535, Injury Clearance: 428, Challenge: 243, Take On: 114, Deleted Event: 103, Dispossessed: 54 | - |
| Chipped | 155 | 2205 | Pass: 2197, Deleted Event: 8 | - |
| Unknown (347) | 347 | 1875 | Out: 1858, Deleted Event: 17 | - |
| Direct | 152 | 1594 | Foul: 1066, Pass: 508, Deleted Event: 17, Offside Pass: 3 | - |
| Related Event ID | 55 | 1260 | Attempt Saved: 236, Player Off: 231, Player On: 231, Miss: 183, End Delay: 149, Foul: 69, Card: 69, Goal: 52, Deleted Event: 23, Post: 12, Chance Missed: 3, Unknown (84): 2 | 33 |
| Head Pass | 3 | 1236 | Pass: 1211, Deleted Event: 23, Offside Pass: 2 | - |
| Foul | 13 | 1093 | Foul: 1010, Card: 73, Deleted Event: 10 | - |
| Player Not Visible | 189 | 947 | Pass: 759, Ball Touch: 63, Referee Drop Ball: 24, Ball Recovery: 19, Unknown (80): 16, Foul: 12, Deleted Event: 11, Player Off: 9, Player On: 9, Offside Provoked: 9, Out: 4, Card: 3, Clearance: 2, Offside Pass: 2, Aerial: 2, Keeper Pick-up: 1, Start Delay: 1, Interception: 1 | - |
| Throw-in | 107 | 922 | Pass: 921, Deleted Event: 1 | - |
| Launch | 157 | 904 | Pass: 895, Deleted Event: 9 | - |
| Deleted Event Type | 144 | 902 | Deleted Event: 902 | 3 |
| Right Footed | 20 | 850 | Pass: 522, Attempt Saved: 175, Miss: 102, Goal: 35, Post: 7, Deleted Event: 5, Offside Pass: 3, Unknown (84): 1 | - |
| Cross | 2 | 846 | Pass: 837, Deleted Event: 6, Offside Pass: 3 | - |
| Head | 15 | 810 | Clearance: 619, Miss: 60, Interception: 52, Attempt Saved: 36, Deleted Event: 24, Goal: 14, Post: 5 | - |
| Unknown (346) | 346 | 776 | Out: 762, Deleted Event: 14 | - |
| xT | 178 | 739 | Tackle: 677, Save: 34, Deleted Event: 28 | - |
| Unknown (399) | 399 | 686 | Unknown (83): 611, Deleted Event: 75 | c0ewvrtk657uw4t5rlv87mq51 |
| Goal Mouth Z | 103 | 658 | Attempt Saved: 320, Miss: 238, Goal: 72, Post: 15, Deleted Event: 11, Unknown (84): 2 | 19 |
| Goal Mouth Y | 102 | 658 | Attempt Saved: 320, Miss: 238, Goal: 72, Post: 15, Deleted Event: 11, Unknown (84): 2 | 50.9 |
| Intentional Assist | 154 | 633 | Pass: 312, Attempt Saved: 134, Miss: 120, Goal: 43, Deleted Event: 11, Post: 8, Chance Missed: 3, Unknown (84): 2 | - |
| Unknown (385) | 385 | 605 | Tackle: 426, Interception: 179 | - |
| Player Position | 44 | 595 | Player Off: 231, Player On: 231, Formation Change: 81, Team Set Up: 50, Deleted Event: 2 | 1, 3, 3, 2, 2, 2, 3, 3, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5 |
| Jersey Number | 59 | 595 | Player Off: 231, Player On: 231, Formation Change: 81, Team Set Up: 50, Deleted Event: 2 | 1, 19, 13, 31, 5, 40, 17, 4, 30, 32, 20, 22, 27, 16, 3, 36, 10, 8, 21, 9 |
| Free Kick Taken | 5 | 589 | Pass: 579, Deleted Event: 7, Offside Pass: 3 | - |
| Attempted Tackle | 265 | 576 | Foul: 572, Deleted Event: 4 | - |
| Lay-off | 156 | 526 | Pass: 523, Deleted Event: 3 | - |
| Left Footed | 72 | 523 | Pass: 315, Attempt Saved: 105, Miss: 75, Goal: 23, Post: 3, Deleted Event: 2 | - |
| GK Y Coordinate | 231 | 519 | Miss: 238, Attempt Saved: 181, Goal: 72, Post: 15, Deleted Event: 11, Unknown (84): 2 | 50.9 |
| GK X Coordinate | 230 | 519 | Miss: 238, Attempt Saved: 181, Goal: 72, Post: 15, Deleted Event: 11, Unknown (84): 2 | 98.2 |
| Out-swinger | 224 | 518 | Pass: 516, Offside Pass: 2 | - |
| Unknown (465) | 465 | 501 | Take On: 500, Deleted Event: 1 | - |
| Assisted | 29 | 499 | Attempt Saved: 236, Miss: 183, Goal: 52, Post: 12, Deleted Event: 11, Chance Missed: 3, Unknown (84): 2 | - |
| Blocked Pass | 236 | 477 | Pass: 468, Deleted Event: 9 | - |
| Left | 73 | 462 | Corner Awarded: 393, Miss: 50, Deleted Event: 12, Penalty Faced: 4, Post: 3 | - |
| Regular Play | 22 | 452 | Attempt Saved: 210, Miss: 150, Goal: 36, Pass: 27, Deleted Event: 17, Post: 10, Unknown (84): 2 | - |
| Assist | 210 | 450 | Pass: 449, Deleted Event: 1 | 13 |
| Tactical | 42 | 426 | Player Off: 213, Player On: 213 | - |
| Out of Play | 167 | 414 | Clearance: 266, Tackle: 145, Deleted Event: 3 | - |
| Goal Kick | 124 | 377 | Pass: 376, Deleted Event: 1 | - |
| Blocked X Coordinate | 146 | 374 | Attempt Saved: 320, Miss: 46, Deleted Event: 8 | 86.8 |
| Blocked Y Coordinate | 147 | 374 | Attempt Saved: 320, Miss: 46, Deleted Event: 8 | 56.1 |
| Unknown (384) | 384 | 371 | Tackle: 211, Interception: 160 | - |
| Unknown (328) | 328 | 339 | Miss: 137, Attempt Saved: 136, Goal: 49, Post: 8, Deleted Event: 7, Unknown (84): 2 | - |
| In-swinger | 223 | 282 | Pass: 281, Offside Pass: 1 | - |
| Unknown (464) | 464 | 273 | Take On: 273 | - |
| Corner Taken | 6 | 257 | Pass: 257 | - |
| Box-Centre | 17 | 255 | Attempt Saved: 108, Miss: 84, Goal: 44, Deleted Event: 10, Post: 8, Unknown (84): 1 | - |
| Unknown (383) | 383 | 250 | Tackle: 132, Interception: 117, Deleted Event: 1 | - |
| Flick-on | 168 | 248 | Pass: 234, Deleted Event: 14 | - |
| Unknown (294) | 294 | 232 | Foul: 226, Deleted Event: 6 | - |
| Shot Classification | 292 | 231 | Player On: 231 | 4 |
| Body Part | 293 | 231 | Player On: 231 | 5 |
