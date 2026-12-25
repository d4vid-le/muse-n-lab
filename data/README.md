# Data notes

- `lab.json` — narrative source for the lab page (hypothesis, arms, criteria, runs, baseline).
- GSM8K train traces (`data/gsm8k_train.jsonl`, 7,473 rows) are **not** committed here; they
  come from the public openai/grade-school-math `train.jsonl` (MIT). The training scripts
  expect that file at `data/gsm8k_train.jsonl`. No benchmark questions were used for training.
