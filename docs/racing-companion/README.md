# Racing Companion (working name: Pitwall Cloud)

Cloud telemetry and video debriefs for junior single-seater teams (F4 → F2), plus an AI race coach.

1. [01-research-and-concept.md](01-research-and-concept.md): how car data becomes graphs today, the gap, the idea, market, risks
2. [02-prd.md](02-prd.md): product requirements: users and roles, journeys, requirements, metrics, pricing, roadmap
3. [03-feature-engineering.md](03-feature-engineering.md): architecture, data model, telemetry maths, video sync, AI coach, build tickets
5. [04-engineering-build-plan.md](04-engineering-build-plan.md): sprint-by-sprint build plan, what data to send, team, risks
6. [preview/index.html](preview/index.html): interactive analysis screen; drop a CSV export on it
4. [prototype/telemetry_pipeline.py](prototype/telemetry_pipeline.py): runnable: CSV export → laps → distance → delta → corner metrics → overlay chart

```bash
pip install pandas numpy matplotlib
python prototype/telemetry_pipeline.py --demo        # synthetic session
python prototype/telemetry_pipeline.py my_export.csv # your logger's CSV export
```
