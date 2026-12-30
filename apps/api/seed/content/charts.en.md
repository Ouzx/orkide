---
type: post
locale: en
slug: every-chart
title: Every chart a post can hold
summary: One of each, with numbers made up for the occasion.
status: published
publishedAt: 2026-01-05T09:00:00.000Z
category: engineering
---

## Before and after

```chart
type: dots
title: Kettles that boil in time
note: Share of boils under three minutes, 0 to 100.
description: Seven kitchens before and after descaling. The office goes from 24 to 96, two kitchens stay the same, and the workshop gets worse.
range: 0 to 100

| Kitchen            | Before | After |
| ------------------ | -----: | ----: |
| The office         |     24 |    96 |
| A shared flat      |     58 |   100 |
| Grandmother's      |     90 |    92 |
| The lab            |    100 |   100 |
| A camper van       |     70 |    84 |
| The workshop       |     97 |    81 |
| The teapot (error) |    4.5 |   4.5 |
```

## Bars

```chart
type: bars
split: yes
title: Same tea, three times the wait
description: Two bar charts over four steeping times. Taste stays near 94 out of 100 while the wait goes from 1.1 to 3.5 minutes.

| Steeping | Taste, 0 to 100 | Minutes |
| -------- | --------------: | ------: |
| short    |            93.8 |     1.1 |
| medium   |            94.1 |     1.3 |
| long     |            94.0 |     1.6 |
| forgot   |            92.2 |     3.5 |
```

```chart
type: bars
title: Time to first byte
note: Milliseconds, by route and cache.
description: Cold requests take 380 to 640 ms, warm ones 88 to 210, cached ones under 10.
limit: 500 Budget

| Route      | Cold | Warm | Cached |
| ---------- | ---: | ---: | -----: |
| /blog      |  412 |   96 |      8 |
| /portfolio |  380 |   88 |      7 |
| /search    |  640 |  210 |      0 |
```

```chart
type: bars
title: Change since last week
description: Home is 12.5 percent faster, the blog 3 percent slower, the portfolio 4 percent faster.

| Page                             | Change, % |
| -------------------------------- | --------: |
| Home                             |     -12.5 |
| Blog                             |         3 |
| The portfolio, with all its maps |        -4 |
```

```chart
type: bars
stack: yes
title: Where a build goes
note: Seconds.
description: Three builds of 137, 71 and 81 seconds. Compiling and testing take most of each.

| Build     | Install | Compile | Test | Deploy |
| --------- | ------: | ------: | ---: | -----: |
| Monday    |      20 |      45 |   60 |     12 |
| Tuesday   |      18 |      40 |    2 |     11 |
| Wednesday |      19 |      22 |   30 |     10 |
```

## Columns

```chart
type: columns
stack: yes
line: Goal
dashed: Goal
title: Requests in a week
note: Thousands a day, by outcome.
description: Requests grow from 31 to 52 thousand a day. Errors jump on Wednesday and Thursday, during an outage, and the goal of 40 is passed on Friday.
band: Wed to Thu, Outage

| Day | Served | Failed | Goal |
| --- | -----: | -----: | ---: |
| Mon |     30 |      1 |   40 |
| Tue |     34 |      1 |   40 |
| Wed |     22 |     14 |   40 |
| Thu |     20 |     18 |   40 |
| Fri |     44 |      1 |   40 |
| Sat |     48 |      1 |   40 |
| Sun |     51 |      1 |   40 |
```

```chart
type: columns
title: Releases a month
description: Releases go from 2 in January to 9 in April.

| Month | Releases |
| ----- | -------: |
| Jan   |        2 |
| Feb   |        5 |
| Mar   |        4 |
| Apr   |        9 |
```

## Lines

```chart
type: lines
title: Memory over a run
note: Megabytes, by week.
description: The API grows from 12,000 to 23,700 MB over 14 weeks, the web app moves between 9,000 and 16,000 with one week missing, and jobs stay low.
area: yes
limit: 25000 Limit

| Week    |   API |   Web | Jobs |
| ------- | ----: | ----: | ---: |
| Week 1  | 12000 |  9000 | 3000 |
| Week 2  | 12900 | 11800 | 3100 |
| Week 3  | 13800 | 14600 | 3200 |
| Week 4  | 14700 |  9700 | 3300 |
| Week 5  | 15600 | 12500 | 3400 |
| Week 6  | 16500 | 15300 | 3500 |
| Week 7  | 17400 |       | 3600 |
| Week 8  | 18300 | 13200 | 3700 |
| Week 9  | 19200 | 16000 | 3800 |
| Week 10 | 20100 | 11100 | 3900 |
| Week 11 | 21000 | 13900 | 4000 |
| Week 12 | 21900 |  9000 | 4100 |
| Week 13 | 22800 | 11800 | 4200 |
| Week 14 | 23700 | 14600 | 4300 |
```

```chart
type: lines
smooth: yes
x: scale
title: Answers under load
note: Milliseconds, by requests at once.
description: The median stays under 60 ms up to 400 requests at once, while the slowest one in a hundred passes 300.

| At once | Median | Slowest 1 % |
| ------- | -----: | ----------: |
| 1       |     12 |          31 |
| 50      |     14 |          48 |
| 100     |     18 |          90 |
| 400     |     57 |         310 |
```

```chart
type: lines
stack: share
title: What the traffic is made of
description: Phones grow from a third to more than half of the traffic in four quarters.

| Quarter | Phone | Desktop | Agents |
| ------- | ----: | ------: | -----: |
| Q1      |   120 |     210 |     20 |
| Q2      |   180 |     200 |     45 |
| Q3      |   260 |     190 |     90 |
| Q4      |   380 |     180 |    140 |
```

## A whole, a goal, a glance

```chart
type: donut
title: A day of the kettle
note: Minutes.
description: Of 24 minutes, 11 go to boiling, 8 to steeping, 4 to waiting for someone to notice, and 1 to pouring.

| Part                          | Minutes |
| ----------------------------- | ------: |
| Boiling                       |      11 |
| Steeping                      |       8 |
| Waiting for someone to notice |       4 |
| Pouring                       |       1 |
```

```chart
type: meters
title: Goals of the week
description: Tests are at 412 of 400, docs at 18 of 24, translations at 130 of 520.

| Goal         | Done | Wanted |
| ------------ | ---: | -----: |
| Tests        |  412 |    400 |
| Docs         |   18 |     24 |
| Translations |  130 |    520 |
```

```chart
type: sparks
title: The last seven days
description: Visits rise from 410 to 730, errors fall from 9 to 1, and build time stays near 80 seconds.

| Measure       | Mon | Tue | Wed | Thu | Fri | Sat | Sun |
| ------------- | --: | --: | --: | --: | --: | --: | --: |
| Visits        | 410 | 455 | 430 | 520 | 610 | 700 | 730 |
| Errors        |   9 |   7 |  12 |   5 |   3 |   2 |   1 |
| Build seconds |  82 |  81 |  84 |  80 |  79 |  81 |  80 |
```
