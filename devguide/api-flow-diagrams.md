# TB40 v0.3 API & User Interaction Flows

Sequence diagrams for the adaptive assessment engine.

## 1. Fast-Track Anonymous Start

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend (/)
    participant API as Backend API

    U->>FE: Click "Tes TB40 Dewasa"
    FE->>API: POST /api/v0.3/submissions {is_anonymous: true, type: "tb40"}
    API-->>FE: {id, status: "incomplete", current_tier: "tier_1", sequence_number: 1}
    FE->>FE: localStorage.setItem(id)
    FE->>FE: window.location.href = /test?id={id}
```

## 2. Tier 1 — Social Energy Allocation

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend (/test)
    participant API as Backend API

    FE->>API: GET /api/v0.3/submissions/:id
    API-->>FE: {answers: {}, current_tier: "tier_1", next_tier: "tier_1", sequence_number: 1}

    U->>FE: Adjust introvert/extrovert slider
    U->>FE: Click "Simpan & Lanjutkan"
    FE->>API: POST /:id/evaluate {sequence_number: 2, answers: {tier_1: {introvert: 60, extrovert: 40}}}
    API-->>FE: {status: "incomplete", next_tier: "tier_2", sequence_number: 2, halfway_report: {...}}
```

## 3. Tier 2 — Forced Ranking

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend (/test)
    participant API as Backend API

    U->>FE: Select Karsa #1, Cipta #2, Rasa #3
    U->>FE: Click "Simpan & Lihat Hasil Awal"
    FE->>API: POST /:id/evaluate {sequence_number: 3, answers: {tier_2: ["karsa","cipta","rasa"]}}
    API-->>FE: {status: "incomplete", next_tier: "profile_required", sequence_number: 3, halfway_report: {completion_percentage: 50, preliminary_results: {panggilan, ranked_categories, svg, ...}}}

    FE->>FE: Show teaser card with 50% results + 6-domain bar graph
    FE->>FE: Show "Lengkapi Profil & Lanjutkan" CTA
```

## 4. Profile Gate — Unlock Tier 3

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend (/test)
    participant API as Backend API

    U->>FE: Click "Lengkapi Profil & Lanjutkan"
    FE->>FE: Open profile modal

    U->>FE: Enter name, age, observer mode
    U->>FE: Click "Buka & Lanjut ke Tier 3"
    FE->>API: PATCH /:id/profile {subject_name, age, is_observer}
    API->>API: Re-evaluate with is_anonymous: false
    API-->>FE: {status: "incomplete", next_tier: "tier_3", questions: [sub_1, sub_2, sub_3], range_labels: [...], current_part: 1, total_parts: 6, part_title: "..."}

    FE->>FE: Close modal, seed schema.questions from response
    FE->>FE: Show tier 3 sliders for part 1/6
```

## 5. Tier 3 — 18 Subgroups (6 Parts × 3 Questions)

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend (/test)
    participant API as Backend API

    loop Part 1 → 6
        U->>FE: Adjust sliders (or use default values)
        U->>FE: Click "Lanjutkan ➔"

        FE->>FE: Pre-fill defaults for untouched questions
        FE->>FE: sequence_number = ref.current + 1
        FE->>API: POST /:id/evaluate {sequence_number: N, answers: {tier_3: {sub_1: 80, sub_2: 70, ...}}}

        alt Part < 6
            API-->>FE: {status: "incomplete", next_tier: "tier_3", current_part: P, total_parts: 6, questions: [next 3 sub_*], sequence_number: N}
            FE->>FE: Update schema.questions from response
            FE->>FE: sequenceNumberRef = res.sequence_number
        else Part 6 (all 18 subgroups answered)
            API-->>FE: {status: "complete", next_tier: "tier_4", current_part: 6, total_parts: 6, result: {julukan, svg_ranked, svg_actual, ranked_categories, ...}}
            FE->>FE: isComplete = true
            FE->>FE: Show "Lihat Laporan Analisis Lengkap" button
        end
    end

    U->>FE: Click "Lihat Laporan Analisis Lengkap"
    FE->>FE: isComplete=true + no tier_4 answers → navigate to /result
```

## 6. Tier 4 — Precision Mode (40 Pillars, 18 Rounds)

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend (/test)
    participant API as Backend API
    participant R as Frontend (/result)

    Note over R: User views tier 3 report
    U->>R: Click "Presisi Mode Tier 4"
    R->>FE: navigate to /test?id={id}

    FE->>API: GET /:id
    API-->>FE: {status: "complete", next_tier: "tier_4", current_tier: "tier_4"}
    FE->>FE: isComplete = true, currentTier = "tier_4"

    U->>FE: Click "Lihat Laporan Presisi Full"
    FE->>API: POST /:id/evaluate {sequence_number: N, answers: {tier_4: {}}, request_precision: true}
    API-->>FE: {status: "incomplete", next_tier: "tier_4", current_part: 1, total_parts: 18, questions: [p_N, ...]}

    loop Round 1 → 18
        U->>FE: Adjust pillar sliders
        U->>FE: Click "Lanjutkan Presisi ➔"
        FE->>API: POST /:id/evaluate {sequence_number: N+1, answers: {tier_4: {p_1: 70, p_5: 45, ...}}, request_precision: true}
        alt Round < 18
            API-->>FE: {status: "incomplete", next_tier: "tier_4", questions: [next pillars], current_part: R, total_parts: 18}
        else Round 18 (all 40 pillars)
            API-->>FE: {status: "complete", next_tier: "tier_4", result: {full precision results}}
        end
    end

    U->>FE: Click "Lihat Laporan Presisi Full"
    FE->>FE: isComplete + tier_4 answers exist → send final evaluate
    FE->>FE: res.status === "complete" → navigate to /result
```

## 7. Result Page — Data Loading

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend (/result)
    participant API as Backend API

    U->>FE: Open /result?id={submissionId}

    FE->>API: GET /api/v0.3/submissions/:id/share
    API-->>FE: {id, result, results, status, next_tier, halfway_report, current_tier, type}

    alt Share has result or halfway_report
        FE->>FE: setReportData(share)
    else Share empty
        FE->>API: GET /api/v0.3/submissions/:id
        API-->>FE: {id, result, answers, status, next_tier, current_part, questions, ...}
        FE->>FE: setReportData(full)
    end

    FE->>FE: resData = reportData.result ?? reportData.halfway_report.preliminary_results

    FE->>FE: Render sections:
    Note over FE: • Persona title (julukan/panggilan)
    Note over FE: • Ego warning banner
    Note over FE: • Gaya Belajar + Bahasa Hati cards
    Note over FE: • 6-domain butterfly ECharts bar graph
    Note over FE: • Top 5 / Bottom 5 bakat subgroups
    Note over FE: • TB40 SVG tree diagram (ranked/actual)
    Note over FE: • Lalai/Lebih character warnings
    Note over FE: • Career & education recommendations
    Note over FE: • Tier 4 precision CTA
```

## 8. Resume on Page Reload

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend (/test)
    participant API as Backend API

    U->>FE: Open /test?id={savedId}
    FE->>API: GET /api/v0.3/submissions/:id
    API-->>FE: {id, answers: {tier_1: {...}, tier_3: {sub_1: 80, ...}}, current_tier: "tier_3", next_tier: "tier_3", sequence_number: 5, current_part: 3, total_parts: 6, questions: [...], status: "incomplete"}

    FE->>FE: sequenceNumberRef = 5 (from server)
    FE->>FE: Restore slider values from answers
    FE->>FE: Restore accumulatedTier3Ref from answers.tier_3
    FE->>FE: schema.questions from GET response
    FE->>FE: Show tier 3 part 3/6 with correct questions

    U->>FE: Continue answering...
    FE->>API: POST /:id/evaluate {sequence_number: 6, answers: {tier_3: {accumulated + new}}}
```

## 9. Sequence Number Flow (Monotonic Counter)

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant API as Backend

    Note over FE,API: Tier 1
    FE->>API: evaluate {sequence_number: 1}
    API-->>FE: {sequence_number: 1}
    FE->>FE: ref = 1

    Note over FE,API: Tier 2
    FE->>API: evaluate {sequence_number: 2}
    API-->>FE: {sequence_number: 2}
    FE->>FE: ref = 2

    Note over FE,API: Profile (no sequence change)
    FE->>API: PATCH /profile
    API-->>FE: {no sequence_number in response}
    FE->>FE: ref stays 2

    Note over FE,API: Tier 3 Parts 1-6
    loop Each part
        FE->>FE: nextSeq = ref + 1
        FE->>API: evaluate {sequence_number: nextSeq}
        API-->>FE: {sequence_number: nextSeq}
        FE->>FE: ref = nextSeq
    end

    Note over FE,API: If 409 conflict
    FE->>API: evaluate {sequence_number: 3}
    API-->>FE: 409 {current_sequence: 5}
    FE->>FE: ref = 5 (resync)
```

## 10. Anonymous vs Profiled Submission Lifecycle

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend
    participant API as Backend

    rect rgb(230, 240, 255)
        Note over U,API: Anonymous (Fast-Track)
        U->>FE: Click "Tes Dewasa"
        FE->>API: POST /submissions {is_anonymous: true}
        API-->>FE: {status: "incomplete", is_anonymous: true}
        Note over API: status = incomplete (not complete)
    end

    rect rgb(255, 240, 230)
        Note over U,API: Profiled (After Profile Gate)
        FE->>API: PATCH /profile {subject_name: "Ahmad"}
        API->>API: is_anonymous = false
        API-->>FE: {is_anonymous: false, subject_name: "Ahmad"}
        Note over API: Observer: subject_name visible in share
        Note over API: Non-observer: subject_name hidden in share
    end

    rect rgb(230, 255, 230)
        Note over U,API: Complete
        FE->>API: evaluate (tier 3 complete)
        API-->>FE: {status: "complete", next_tier: "tier_4"}
        Note over API: Result available via /share and /submissions/:id
    end
```
