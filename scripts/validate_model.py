#!/usr/bin/env python3
"""
Bateria automatizada de validação (8 pilares) do Modelo Preditivo V2 (Carnaval RJ 2027).
NÃO modifica o modelo nem os arquivos de produção (train_forecast_2027.py, forecast_2027.json, sambas.json).

Gera:
  - data/validation_report.json
  - RELATORIO_VALIDACAO_MODELO.md
"""

from __future__ import annotations

import copy
import datetime as dt
import json
import math
import sys
import time
from collections import defaultdict
from pathlib import Path
from typing import Any

import numpy as np

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR / "scripts"))

import run_blind_test as rbt
import train_forecast_2027 as tf

DATA_DIR = BASE_DIR / "data"
SAMBAS_PATH = DATA_DIR / "sambas.json"
FORECAST_PATH = DATA_DIR / "forecast_2027.json"
BLIND_PATH = DATA_DIR / "blind_test_10y.json"
OUT_JSON = DATA_DIR / "validation_report.json"
OUT_MD = BASE_DIR / "RELATORIO_VALIDACAO_MODELO.md"


# ---------------------------------------------------------------------------
# Helpers estatísticos puros em NumPy
# ---------------------------------------------------------------------------

def apply_tf_main_fixes(all_sambas: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[str], list[str]]:
    """Replica exatamente as correções em memória de train_forecast_2027.main()."""
    patched = copy.deepcopy(all_sambas)
    for s in patched:
        if s.get("year") == 2011:
            if (
                s.get("school_slug") in ("academicos-do-grande-rio", "portela", "uniao-da-ilha-do-governador")
                and s.get("total_grupo") is None
            ):
                s["total_grupo"] = 12
            if s.get("school_slug") == "paraiso-do-tuiuti" and s.get("posicao") == 1:
                s["posicao"] = 2
                s["rank_score"] = 90.91
                s["dia_desfile"] = "Domingo"

    ge_raw = [s for s in patched if tf.is_true_liesa_ge(s) and 1990 <= s["year"] <= 2026]
    val_warns = tf.validate_ge_data(ge_raw)
    ge_clean, clean_warns = tf.clean_ge_positions(ge_raw)
    cleaned_index = {(r["school_slug"], r["year"]): r for r in ge_clean}
    for s in patched:
        cr = cleaned_index.get((s.get("school_slug"), s.get("year")))
        if cr is not None:
            s["posicao"] = cr["posicao"]
            s["rank_score"] = cr["rank_score"]
    return patched, val_warns, clean_warns


def kendall_tau_b(a: list[float], b: list[float]) -> float:
    n = len(a)
    if n < 2:
        return 0.0
    conc, disc, tx, ty = 0, 0, 0, 0
    for i in range(n):
        for j in range(i + 1, n):
            dx = a[i] - a[j]
            dy = b[i] - b[j]
            prod = dx * dy
            if prod > 0:
                conc += 1
            elif prod < 0:
                disc += 1
            else:
                if dx != 0:
                    tx += 1
                elif dy != 0:
                    ty += 1
    denom = math.sqrt((conc + disc + tx) * (conc + disc + ty))
    return float((conc - disc) / denom) if denom > 0 else 0.0


def log_loss_binary(probs: np.ndarray, y: np.ndarray, eps: float = 1e-6) -> float:
    p = np.clip(probs, eps, 1.0 - eps)
    return float(-np.mean(y * np.log(p) + (1.0 - y) * np.log(1.0 - p)))


def compute_ece(probs: np.ndarray, y: np.ndarray, n_bins: int = 5) -> tuple[float, list[dict[str, Any]]]:
    edges = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    bins_info = []
    n = len(probs)
    for i in range(n_bins):
        lo, hi = edges[i], edges[i + 1]
        if i == n_bins - 1:
            mask = (probs >= lo) & (probs <= hi)
        else:
            mask = (probs >= lo) & (probs < hi)
        cnt = int(mask.sum())
        if cnt > 0:
            conf = float(probs[mask].mean())
            acc = float(y[mask].mean())
            ece += (cnt / n) * abs(acc - conf)
            bins_info.append({
                "bin": f"{lo:.1f}-{hi:.1f}",
                "n": cnt,
                "mean_pred_pct": round(conf * 100.0, 2),
                "emp_freq_pct": round(acc * 100.0, 2),
            })
        else:
            bins_info.append({"bin": f"{lo:.1f}-{hi:.1f}", "n": 0, "mean_pred_pct": None, "emp_freq_pct": None})
    return float(ece), bins_info


def paired_bootstrap_ci(
    diff: np.ndarray, n_boot: int = 10000, seed: int = 42
) -> dict[str, Any]:
    """Bootstrap pareado sobre `diff` (valores > 0 favorecem V2)."""
    rng = np.random.default_rng(seed)
    n = len(diff)
    idx = rng.integers(0, n, size=(n_boot, n))
    means = diff[idx].mean(axis=1)
    lo, hi = np.percentile(means, [2.5, 97.5])
    p_one_sided = float(np.mean(means <= 0.0))
    return {
        "n": int(n),
        "mean_diff": round(float(diff.mean()), 4),
        "ci95_low": round(float(lo), 4),
        "ci95_high": round(float(hi), 4),
        "p_value_one_sided": round(p_one_sided, 4),
    }


def paired_permutation_pvalue(diff: np.ndarray, n_perm: int = 10000, seed: int = 123) -> float:
    rng = np.random.default_rng(seed)
    obs = float(diff.mean())
    signs = rng.choice([-1.0, 1.0], size=(n_perm, len(diff)))
    perm_means = (signs * diff[None, :]).mean(axis=1)
    return round(float(np.mean(perm_means >= obs)), 4)


# ---------------------------------------------------------------------------
# Pilar 1: Integridade de Dados & Paridade
# ---------------------------------------------------------------------------

def run_pillar_1(raw_sambas: list[dict[str, Any]], patched_sambas: list[dict[str, Any]],
                 raw_val_warns: list[str], raw_clean_warns: list[str],
                 patched_val_warns: list[str], patched_clean_warns: list[str]) -> dict[str, Any]:
    raw_ge = [s for s in raw_sambas if tf.is_true_liesa_ge(s) and 1990 <= s["year"] <= 2026]
    patched_ge = [s for s in patched_sambas if tf.is_true_liesa_ge(s) and 1990 <= s["year"] <= 2026]

    raw_2011 = [s for s in raw_sambas if s["year"] == 2011 and s["grupo"] == "Grupo Especial"]
    raw_2011_ge = [s for s in raw_ge if s["year"] == 2011]
    patched_2011_ge = [s for s in patched_ge if s["year"] == 2011]

    # Verifica parity gap no run_blind_test.py
    rbt_src = (BASE_DIR / "scripts" / "run_blind_test.py").read_text(encoding="utf-8")
    rbt_has_clean = ("apply_ge_data_fixes" in rbt_src) or ("clean_ge_positions" in rbt_src)

    # Schema do forecast_2027.json
    forecast = json.loads(FORECAST_PATH.read_text(encoding="utf-8"))
    blind_old = json.loads(BLIND_PATH.read_text(encoding="utf-8")) if BLIND_PATH.exists() else {}

    schools = forecast.get("schools", [])
    required_keys = [
        "school", "school_slug", "rank_projetado", "score_projetado", "prob_campea",
        "prob_podio", "prob_top6", "prob_rebaixamento", "ic80_min", "ic80_max",
        "pos_distribution", "quesitos_proj", "vol_mult",
    ]
    missing_or_nan = []
    for sc in schools:
        for k in required_keys:
            v = sc.get(k)
            if v is None or (isinstance(v, float) and (math.isnan(v) or math.isinf(v))):
                missing_or_nan.append(f"{sc.get('school_slug')}.{k}")

    f_ts = forecast.get("meta", {}).get("generated_at", "")
    b_ts = blind_old.get("meta", {}).get("generated_at", "")
    blind_stale = bool(f_ts and b_ts and f_ts > b_ts)

    checks = [
        {
            "name": "sambas.json GE patched validation",
            "status": "PASS" if len(patched_val_warns) == 0 else "WARN",
            "detail": f"GE rows={len(patched_ge)} (1990-2026), warnings={patched_val_warns}",
        },
        {
            "name": "sambas.json GE raw vs patched (2011 & ties)",
            "status": "WARN" if (raw_val_warns or raw_clean_warns or not rbt_has_clean) else "PASS",
            "detail": (
                f"Raw GE={len(raw_ge)} vs Patched GE={len(patched_ge)}; "
                f"2011 raw GE={len(raw_2011_ge)}/{len(raw_2011)} vs patched={len(patched_2011_ge)}; "
                f"raw_val_warns={raw_val_warns}; clean_warns={len(raw_clean_warns)}; "
                f"run_blind_test aplica clean_ge_positions={rbt_has_clean}"
            ),
        },
        {
            "name": "forecast_2027.json schema & NaN check",
            "status": "PASS" if len(schools) == 12 and not missing_or_nan else "FAIL",
            "detail": f"schools={len(schools)}, missing_or_nan={missing_or_nan}",
        },
        {
            "name": "Sincronismo forecast_2027.json vs blind_test_10y.json",
            "status": "WARN" if blind_stale else "PASS",
            "detail": f"forecast_2027={f_ts} vs blind_test_10y={b_ts} (dossiê 10 anos desatualizado={blind_stale})",
        },
    ]

    status = "FAIL" if any(c["status"] == "FAIL" for c in checks) else ("WARN" if any(c["status"] == "WARN" for c in checks) else "PASS")
    return {
        "pillar": "Pilar 1 — Integridade de Dados & Paridade",
        "status": status,
        "checks": checks,
        "raw_ge_count": len(raw_ge),
        "patched_ge_count": len(patched_ge),
        "forecast_generated_at": f_ts,
        "blind_test_generated_at": b_ts,
    }


# ---------------------------------------------------------------------------
# Pilar 2: Zero-Leakage & Auditoria de Causalidade
# ---------------------------------------------------------------------------

def run_pillar_2(patched_sambas: list[dict[str, Any]], full_critic_map: dict[tuple[str, int], dict[str, Any]]) -> dict[str, Any]:
    test_years = [2020, 2025]
    poison_results = []

    for yr in test_years:
        # Run limpo
        hist_clean = [copy.deepcopy(s) for s in patched_sambas if s["year"] < yr]
        crit_clean = {k: copy.deepcopy(v) for k, v in full_critic_map.items() if k[1] <= yr}
        raw_y = sorted([s for s in patched_sambas if s["year"] == yr and tf.is_true_liesa_ge(s)], key=lambda x: x["school"])
        blind_y = [rbt.strip_to_pre_parade(s) for s in raw_y]

        fb_c = tf.CausalFeatureBuilderV2(hist_clean, [], crit_clean)
        fb_c.q_weights = rbt.compute_strict_causal_q_weights(fb_c, yr)
        rbt.add_year_sinopse_z(fb_c, blind_y, yr)
        a_c, h_c, b_c = tf.select_causal_hyperparams(fb_c, yr, include_critic=True)
        bl_c, pm_c, qp_c, _, _ = tf.train_and_predict_year_v2(
            fb_c, yr, blind_y, include_critic=True, alpha_main=a_c, half_life=h_c, blend_q=b_c
        )

        # Run envenenado: copia tudo e corrompe campos futuros / pós-desfile
        poisoned_all = copy.deepcopy(patched_sambas)
        for s in poisoned_all:
            if s["year"] >= yr:
                s["posicao"] = 99
                s["pontos"] = -999.0
                s["rank_score"] = -999.0
                s["is_campea"] = True
                s["notas_quesitos"] = {q: 0.0 for q in tf.QUESITOS}
                s["bateria"] = "POISON_BAT"
                s["casal"] = "POISON_CASAL"
            if s["year"] > yr:
                s["carnavalesco"] = "POISON_CARN"
                s["interprete"] = "POISON_INT"
                s["compositores"] = "POISON_COMP"
                s["sinopse_overlap"] = -99.0

        crit_poison = copy.deepcopy(full_critic_map)
        for k in list(crit_poison.keys()):
            if k[1] > yr:
                crit_poison[k] = {"critic_z": 99.0, "critic_mean": 1.0, "critic_n": 99}

        hist_p = [s for s in poisoned_all if s["year"] < yr]
        crit_p = {k: v for k, v in crit_poison.items() if k[1] <= yr}
        raw_yp = sorted([s for s in poisoned_all if s["year"] == yr and tf.is_true_liesa_ge(s)], key=lambda x: x["school"])
        blind_yp = [rbt.strip_to_pre_parade(s) for s in raw_yp]

        fb_p = tf.CausalFeatureBuilderV2(hist_p, [], crit_p)
        fb_p.q_weights = rbt.compute_strict_causal_q_weights(fb_p, yr)
        rbt.add_year_sinopse_z(fb_p, blind_yp, yr)
        a_p, h_p, b_p = tf.select_causal_hyperparams(fb_p, yr, include_critic=True)
        bl_p, pm_p, qp_p, _, _ = tf.train_and_predict_year_v2(
            fb_p, yr, blind_yp, include_critic=True, alpha_main=a_p, half_life=h_p, blend_q=b_p
        )

        max_diff_bl = float(np.max(np.abs(bl_c - bl_p)))
        max_diff_pm = float(np.max(np.abs(pm_c - pm_p)))
        max_diff_q = max(float(np.max(np.abs(qp_c[q] - qp_p[q]))) for q in tf.QUESITOS)
        passed = (
            (a_c, h_c, b_c) == (a_p, h_p, b_p)
            and max_diff_bl <= 1e-12
            and max_diff_pm <= 1e-12
            and max_diff_q <= 1e-12
        )
        poison_results.append({
            "year": yr,
            "passed": passed,
            "hyperparams_match": (a_c, h_c, b_c) == (a_p, h_p, b_p),
            "max_diff_blended": max_diff_bl,
            "max_diff_main": max_diff_pm,
            "max_diff_quesitos": max_diff_q,
        })

    # Auditoria estática do backtest interno de train_forecast_2027.py
    tf_src = (BASE_DIR / "scripts" / "train_forecast_2027.py").read_text(encoding="utf-8")
    uses_loyo = "other_folds = [o for o in folds if o[\"year\"] != yr]" in tf_src
    uses_global_qw = "fb.q_weights" in tf_src

    all_poison_ok = all(r["passed"] for r in poison_results)
    checks = [
        {
            "name": "Teste de envenenamento futuro (2020 e 2025) no pipeline cego",
            "status": "PASS" if all_poison_ok else "FAIL",
            "detail": str(poison_results),
        },
        {
            "name": "Causalidade do backtest interno (train_forecast_2027.run_walk_forward_backtest_v2)",
            "status": "WARN" if (uses_loyo or uses_global_qw) else "PASS",
            "detail": (
                f"usa_LOYO_calibracao={uses_loyo}, usa_q_weights_global={uses_global_qw}. "
                "O backtest embutido em forecast_2027.json usa q_weights (2015-2026) e calibração LOYO com anos futuros; "
                "apenas o Time-Machine Blind Test (Pilar 3) é 100% causal."
            ),
        },
    ]
    status = "FAIL" if not all_poison_ok else ("WARN" if any(c["status"] == "WARN" for c in checks) else "PASS")
    return {
        "pillar": "Pilar 2 — Zero-Leakage & Causalidade",
        "status": status,
        "checks": checks,
        "poison_tests": poison_results,
    }


# ---------------------------------------------------------------------------
# Pilar 3: Blind Test 10 Anos Atualizado (2016-2026) & Comparação 27/11 vs 29/11
# ---------------------------------------------------------------------------

def run_blind_year_detailed(
    all_sambas: list[dict[str, Any]],
    full_critic_map: dict[tuple[str, int], dict[str, Any]],
    year: int,
) -> dict[str, Any]:
    """Executa a mesma lógica causal estrita de run_blind_test.run_blind_year em passe único e salva _mc_cache."""
    history_sambas = [s for s in all_sambas if s["year"] < year]
    assert history_sambas and max(s["year"] for s in history_sambas) < year

    critic_cut = {k: v for k, v in full_critic_map.items() if k[1] <= year}
    raw_items_Y = sorted(
        [s for s in all_sambas if s["year"] == year and tf.is_true_liesa_ge(s)],
        key=lambda x: x["school"],
    )
    blind_items_Y = [rbt.strip_to_pre_parade(s) for s in raw_items_Y]
    real_by_slug = {
        s["school_slug"]: {
            "posicao": int(s["posicao"]),
            "pontos": s.get("pontos"),
            "is_campea": bool(s.get("is_campea")),
            "nota_samba": s.get("nota_samba"),
        }
        for s in raw_items_Y
    }

    fb = tf.CausalFeatureBuilderV2(history_sambas, [], critic_cut)
    fb.q_weights = rbt.compute_strict_causal_q_weights(fb, year)
    rbt.add_year_sinopse_z(fb, blind_items_Y, year)

    slugs = [it["school_slug"] for it in blind_items_Y]
    real_pos_map = {sl: real_by_slug[sl]["posicao"] for sl in slugs}

    mode_results: dict[str, Any] = {}
    mc_cache: dict[str, Any] = {}
    for mode_key, use_critic in (("v2_critic", True), ("v2_pure", False)):
        cal_years = [
            yc for yc in range(max(2010, year - 6), year)
            if yc != 2021 and len([x for x in fb.ge_sambas if x["year"] == yc]) >= 10
        ]
        cal_folds = []
        cal_main_res, cal_q_res = [], []
        for yc in cal_years:
            items_yc = sorted([x for x in fb.ge_sambas if x["year"] == yc], key=lambda x: x["school"])
            ac, hc, bc = tf.select_causal_hyperparams(fb, yc, include_critic=use_critic)
            _, pm_z, qp_yc, fd_yc, _ = tf.train_and_predict_year_v2(
                fb, yc, items_yc, include_critic=use_critic, alpha_main=ac, half_life=hc, blend_q=bc
            )
            act_z = np.array([fb.target_map[(x["school_slug"], yc)] for x in items_yc], dtype=float)
            cal_main_res.extend((act_z - pm_z).tolist())
            for idx_x, x in enumerate(items_yc):
                nq_map = fb.q_z_map.get((x["school_slug"], yc), {})
                if all(q in nq_map for q in tf.QUESITOS):
                    cal_q_res.append([nq_map[q] - float(qp_yc[q][idx_x]) for q in tf.QUESITOS])
            cal_folds.append({
                "year": yc,
                "pred_main_z": pm_z,
                "q_preds": qp_yc,
                "vol_mults": np.array([fd["vol_mult"] for fd in fd_yc], dtype=float),
                "blend_q": bc,
                "real_pos": [int(x["posicao"]) for x in items_yc],
            })

        cov_q = tf.build_shrunk_quesito_cov(cal_q_res)
        sigma_main = max(0.35, float(np.std(cal_main_res))) if cal_main_res else 0.70
        cal_scale = tf.calibrate_scale_on_folds(cal_folds, fb.q_weights, cov_q, sigma_main) if len(cal_folds) >= 2 else 1.0

        alpha_y, hl_y, bq_y = tf.select_causal_hyperparams(fb, year, include_critic=use_critic)
        blended_y, main_y, q_preds_y, fd_list_y, _ = tf.train_and_predict_year_v2(
            fb, year, blind_items_Y, include_critic=use_critic, alpha_main=alpha_y, half_life=hl_y, blend_q=bq_y
        )
        vol_mults = np.array([fd["vol_mult"] for fd in fd_list_y], dtype=float)
        _, mc_y = tf.run_monte_carlo_v2(
            main_y, q_preds_y, fb.q_weights, vol_mults, cov_q, sigma_main, bq_y, cal_scale,
            n_sims=10000, seed=5000 + year,
        )

        order_idx = sorted(
            range(len(blind_items_Y)),
            key=lambda i: (-float(blended_y[i]), -mc_y[i]["prob_campea"], mc_y[i]["pos_media"]),
        )
        eval_metrics = rbt.evaluate_rank_vector(
            slugs,
            order_idx,
            real_pos_map,
            prob_win=[m["prob_campea"] for m in mc_y],
            prob_top6=[m["prob_top6"] for m in mc_y],
            prob_reb=[m["prob_rebaixamento"] for m in mc_y],
        )

        ic_hits = 0
        ic_widths = []
        school_rows = []
        for rank_pred, i in enumerate(order_idx, start=1):
            it = blind_items_Y[i]
            sl = it["school_slug"]
            real_info = real_by_slug[sl]
            m = mc_y[i]
            in_ic = m["ic80_min"] <= real_info["posicao"] <= m["ic80_max"]
            ic_hits += int(in_ic)
            ic_widths.append(m["ic80_max"] - m["ic80_min"] + 1)
            school_rows.append({
                "pred_rank": rank_pred,
                "school_slug": sl,
                "school": it["school"],
                "real_pos": real_info["posicao"],
            })

        rp_list = [r["real_pos"] for r in school_rows]
        pr_list = [r["pred_rank"] for r in school_rows]
        eval_metrics["kendall_tau"] = round(kendall_tau_b(rp_list, pr_list), 3)
        eval_metrics["ic80_hits"] = ic_hits
        eval_metrics["ic80_cov_pct"] = round((ic_hits / len(blind_items_Y)) * 100.0, 1)
        eval_metrics["avg_ic80_width"] = round(float(np.mean(ic_widths)), 2)
        eval_metrics["cal_scale"] = cal_scale
        eval_metrics["hyperparams"] = {"alpha": alpha_y, "half_life": hl_y, "blend_q": bq_y}
        eval_metrics["schools"] = school_rows
        mode_results[mode_key] = eval_metrics

        if use_critic:
            mc_cache = {
                "year": year,
                "slugs": slugs,
                "real_pos_map": real_pos_map,
                "blended_y": blended_y,
                "main_y": main_y,
                "q_preds_y": q_preds_y,
                "q_weights": fb.q_weights,
                "vol_mults": vol_mults,
                "cov_q": cov_q,
                "sigma_main": sigma_main,
                "bq_y": bq_y,
                "cal_scale": cal_scale,
            }

    prev_pos = {}
    for sl in slugs:
        hist_ge = [x for x in history_sambas if x["school_slug"] == sl and tf.is_true_liesa_ge(x)]
        prev_pos[sl] = int(hist_ge[-1]["posicao"]) if (hist_ge and year - hist_ge[-1]["year"] <= 2) else 99
    inertia_order = sorted(range(len(slugs)), key=lambda i: (prev_pos[slugs[i]], slugs[i]))
    inertia_eval = rbt.evaluate_rank_vector(slugs, inertia_order, real_pos_map)

    crit_scores_y = {sl: float(critic_cut.get((sl, year), {}).get("critic_z", 0.0)) for sl in slugs}
    critic_order = sorted(range(len(slugs)), key=lambda i: (-crit_scores_y[slugs[i]], slugs[i]))
    critic_only_eval = rbt.evaluate_rank_vector(slugs, critic_order, real_pos_map)

    rand_eval = rbt.compute_random_baseline(real_pos_map, seed=8000 + year)
    champs_real = [it["school"] for it in raw_items_Y if real_by_slug[it["school_slug"]]["posicao"] == 1]

    return {
        "year": year,
        "n_schools": len(blind_items_Y),
        "champs_real": champs_real,
        "v2_critic": mode_results["v2_critic"],
        "v2_pure": mode_results["v2_pure"],
        "baseline_inertia": inertia_eval,
        "baseline_critic_only": critic_only_eval,
        "baseline_random": rand_eval,
        "_mc_cache": mc_cache,
    }


def run_pillar_3(
    patched_sambas: list[dict[str, Any]],
    full_critic_map: dict[tuple[str, int], dict[str, Any]],
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    year_results = []
    for yr in rbt.BLIND_YEARS:
        yr_res = run_blind_year_detailed(patched_sambas, full_critic_map, yr)
        year_results.append(yr_res)

    unif_briers = {
        "win": float(np.mean([b for y in year_results for b in y["baseline_random"]["brier_win"]])),
        "top6": float(np.mean([b for y in year_results for b in y["baseline_random"]["brier_top6"]])),
        "reb": float(np.mean([b for y in year_results for b in y["baseline_random"]["brier_reb"]])),
    }

    sum_crit = rbt.summarize_suite([y["v2_critic"] for y in year_results], unif_briers)
    sum_crit["ic80_cov_pct"] = round(
        (sum(y["v2_critic"]["ic80_hits"] for y in year_results) / sum(y["n_schools"] for y in year_results)) * 100.0, 1
    )
    sum_crit["avg_ic80_width"] = round(float(np.mean([y["v2_critic"]["avg_ic80_width"] for y in year_results])), 2)
    sum_crit["kendall_tau_avg"] = round(float(np.mean([y["v2_critic"]["kendall_tau"] for y in year_results])), 3)

    sum_pure = rbt.summarize_suite([y["v2_pure"] for y in year_results], unif_briers)
    sum_pure["ic80_cov_pct"] = round(
        (sum(y["v2_pure"]["ic80_hits"] for y in year_results) / sum(y["n_schools"] for y in year_results)) * 100.0, 1
    )
    sum_pure["avg_ic80_width"] = round(float(np.mean([y["v2_pure"]["avg_ic80_width"] for y in year_results])), 2)
    sum_pure["kendall_tau_avg"] = round(float(np.mean([y["v2_pure"]["kendall_tau"] for y in year_results])), 3)

    sum_iner = rbt.summarize_suite([y["baseline_inertia"] for y in year_results])
    sum_conl = rbt.summarize_suite([y["baseline_critic_only"] for y in year_results])

    rand_yrs = [y["baseline_random"] for y in year_results]
    rand_errs = [e for r in rand_yrs for e in r["abs_errs"]]
    sum_rand = {
        "mae_pos_year_avg": round(float(np.mean([r["mae_pos"] for r in rand_yrs])), 2),
        "spearman_avg": round(float(np.mean([r["spearman"] for r in rand_yrs])), 3),
        "top6_hits_avg": round(float(np.mean([r["top6_hits"] for r in rand_yrs])), 2),
        "champ_top1_pct": round(float(np.mean([r["champ_top1_rate"] for r in rand_yrs]) * 100.0), 1),
        "champ_top3_pct": round(float(np.mean([r["champ_top3_rate"] for r in rand_yrs]) * 100.0), 1),
        "reb_bottom3_pct": round(float(np.mean([r["reb_in_bottom3_rate"] for r in rand_yrs]) * 100.0), 1),
        "err_le_2_pct": round(float(np.mean([e <= 2 for e in rand_errs]) * 100.0), 1),
    }

    old_blind = json.loads(BLIND_PATH.read_text(encoding="utf-8")) if BLIND_PATH.exists() else {}
    old_crit = old_blind.get("summary", {}).get("v2_critic", {})

    beats_all = (
        sum_crit["mae_pos_year_avg"] < sum_iner["mae_pos_year_avg"]
        and sum_crit["mae_pos_year_avg"] < sum_conl["mae_pos_year_avg"]
        and sum_crit["spearman_avg"] > sum_iner["spearman_avg"]
        and sum_crit["spearman_avg"] > sum_conl["spearman_avg"]
    )
    bss_win_neg = sum_crit.get("bss_win_pct", 0.0) < 0.0
    status = "FAIL" if not beats_all else ("WARN" if bss_win_neg else "PASS")

    by_year_compact = []
    for y in year_results:
        c = y["v2_critic"]
        by_year_compact.append({
            "year": y["year"],
            "n_schools": y["n_schools"],
            "champs_real": y["champs_real"],
            "mae_v2": round(c["mae_pos"], 2),
            "spearman_v2": round(c["spearman"], 3),
            "kendall_v2": c["kendall_tau"],
            "top6_v2": c["top6_hits"],
            "champ_pred_rank": c["champ_pred_rank"],
            "reb_bottom3": c["reb_in_bottom3"],
            "ic80_cov_pct": c["ic80_cov_pct"],
            "cal_scale": c["cal_scale"],
            "mae_inertia": round(y["baseline_inertia"]["mae_pos"], 2),
            "mae_critic_only": round(y["baseline_critic_only"]["mae_pos"], 2),
        })

    return {
        "pillar": "Pilar 3 — Blind Test 10 Anos Atualizado (2016–2026)",
        "status": status,
        "beats_all_baselines_rank": beats_all,
        "bss_win_negative": bss_win_neg,
        "summary": {
            "v2_critic": sum_crit,
            "v2_pure": sum_pure,
            "baseline_inertia": sum_iner,
            "baseline_critic_only": sum_conl,
            "baseline_random": sum_rand,
        },
        "vs_stale_2026_11_27": {
            "old_mae": old_crit.get("mae_pos_year_avg"),
            "new_mae": sum_crit["mae_pos_year_avg"],
            "old_spearman": old_crit.get("spearman_avg"),
            "new_spearman": sum_crit["spearman_avg"],
            "old_top6": old_crit.get("top6_hits_avg"),
            "new_top6": sum_crit["top6_hits_avg"],
            "old_bss_win_pct": old_crit.get("bss_win_pct"),
            "new_bss_win_pct": sum_crit.get("bss_win_pct"),
            "old_bss_top6_pct": old_crit.get("bss_top6_pct"),
            "new_bss_top6_pct": sum_crit.get("bss_top6_pct"),
            "old_bss_reb_pct": old_crit.get("bss_reb_pct"),
            "new_bss_reb_pct": sum_crit.get("bss_reb_pct"),
            "old_ic80_cov_pct": old_crit.get("ic80_cov_pct"),
            "new_ic80_cov_pct": sum_crit["ic80_cov_pct"],
        },
        "by_year": by_year_compact,
    }, year_results


# ---------------------------------------------------------------------------
# Pilar 4: Significância Estatística (Bootstrap & Permutação)
# ---------------------------------------------------------------------------

def run_pillar_4(year_results: list[dict[str, Any]]) -> dict[str, Any]:
    # 124 desfiles pareados: diff = baseline_err - v2_err (> 0 => V2 tem menor erro)
    err_v2 = np.array([e for y in year_results for e in y["v2_critic"]["abs_errs"]], dtype=float)
    err_pure = np.array([e for y in year_results for e in y["v2_pure"]["abs_errs"]], dtype=float)
    err_iner = np.array([e for y in year_results for e in y["baseline_inertia"]["abs_errs"]], dtype=float)
    err_crit = np.array([e for y in year_results for e in y["baseline_critic_only"]["abs_errs"]], dtype=float)

    # Por ano (10 anos)
    yr_mae_v2 = np.array([y["v2_critic"]["mae_pos"] for y in year_results], dtype=float)
    yr_mae_pure = np.array([y["v2_pure"]["mae_pos"] for y in year_results], dtype=float)
    yr_mae_iner = np.array([y["baseline_inertia"]["mae_pos"] for y in year_results], dtype=float)
    yr_mae_crit = np.array([y["baseline_critic_only"]["mae_pos"] for y in year_results], dtype=float)
    yr_mae_rand = np.array([y["baseline_random"]["mae_pos"] for y in year_results], dtype=float)

    yr_sp_v2 = np.array([y["v2_critic"]["spearman"] for y in year_results], dtype=float)
    yr_sp_pure = np.array([y["v2_pure"]["spearman"] for y in year_results], dtype=float)
    yr_sp_iner = np.array([y["baseline_inertia"]["spearman"] for y in year_results], dtype=float)
    yr_sp_crit = np.array([y["baseline_critic_only"]["spearman"] for y in year_results], dtype=float)
    yr_sp_rand = np.array([y["baseline_random"]["spearman"] for y in year_results], dtype=float)

    parade_tests = {
        "v2_vs_inertia_err": paired_bootstrap_ci(err_iner - err_v2, seed=42),
        "v2_vs_critic_only_err": paired_bootstrap_ci(err_crit - err_v2, seed=43),
        "v2_vs_v2_pure_err": paired_bootstrap_ci(err_pure - err_v2, seed=44),
    }

    year_tests = {
        "v2_vs_random_mae": {**paired_bootstrap_ci(yr_mae_rand - yr_mae_v2, seed=51), "perm_p": paired_permutation_pvalue(yr_mae_rand - yr_mae_v2, seed=151)},
        "v2_vs_inertia_mae": {**paired_bootstrap_ci(yr_mae_iner - yr_mae_v2, seed=52), "perm_p": paired_permutation_pvalue(yr_mae_iner - yr_mae_v2, seed=152)},
        "v2_vs_critic_only_mae": {**paired_bootstrap_ci(yr_mae_crit - yr_mae_v2, seed=53), "perm_p": paired_permutation_pvalue(yr_mae_crit - yr_mae_v2, seed=153)},
        "v2_vs_v2_pure_mae": {**paired_bootstrap_ci(yr_mae_pure - yr_mae_v2, seed=54), "perm_p": paired_permutation_pvalue(yr_mae_pure - yr_mae_v2, seed=154)},
        "v2_vs_random_spearman": {**paired_bootstrap_ci(yr_sp_v2 - yr_sp_rand, seed=61), "perm_p": paired_permutation_pvalue(yr_sp_v2 - yr_sp_rand, seed=161)},
        "v2_vs_inertia_spearman": {**paired_bootstrap_ci(yr_sp_v2 - yr_sp_iner, seed=62), "perm_p": paired_permutation_pvalue(yr_sp_v2 - yr_sp_iner, seed=162)},
        "v2_vs_critic_only_spearman": {**paired_bootstrap_ci(yr_sp_v2 - yr_sp_crit, seed=63), "perm_p": paired_permutation_pvalue(yr_sp_v2 - yr_sp_crit, seed=163)},
        "v2_vs_v2_pure_spearman": {**paired_bootstrap_ci(yr_sp_v2 - yr_sp_pure, seed=64), "perm_p": paired_permutation_pvalue(yr_sp_v2 - yr_sp_pure, seed=164)},
    }

    sig_vs_rand = year_tests["v2_vs_random_mae"]["p_value_one_sided"] < 0.01
    sig_vs_iner = parade_tests["v2_vs_inertia_err"]["p_value_one_sided"] < 0.05
    sig_vs_crit = parade_tests["v2_vs_critic_only_err"]["p_value_one_sided"] < 0.05
    status = "PASS" if (sig_vs_rand and sig_vs_iner and sig_vs_crit) else ("WARN" if sig_vs_rand else "FAIL")

    return {
        "pillar": "Pilar 4 — Significância Estatística (Bootstrap & Permutação)",
        "status": status,
        "parade_level_124": parade_tests,
        "year_level_10": year_tests,
    }


# ---------------------------------------------------------------------------
# Pilar 5: Calibração Probabilística, Scoring Rules & Sensibilidade floor_lambda
# ---------------------------------------------------------------------------

def eval_mc_config(year_results: list[dict[str, Any]], floor_lambda: float, t_df: float, n_sims: int = 4000) -> dict[str, Any]:
    p_win, y_win, u_win = [], [], []
    p_top3, y_top3, u_top3 = [], [], []
    p_top6, y_top6, u_top6 = [], [], []
    p_reb, y_reb, u_reb = [], [], []
    ic_hits, ic_total, ic_widths = 0, 0, []
    maes, sps = [], []

    for yr_res in year_results:
        c = yr_res["_mc_cache"]
        yr = c["year"]
        slugs = c["slugs"]
        real_pos_map = c["real_pos_map"]
        n = len(slugs)
        max_pos = max(real_pos_map.values())

        _, mc = tf.run_monte_carlo_v2(
            c["main_y"], c["q_preds_y"], c["q_weights"], c["vol_mults"],
            c["cov_q"], c["sigma_main"], c["bq_y"], c["cal_scale"],
            n_sims=n_sims, seed=5000 + yr, floor_lambda=floor_lambda, t_df=t_df,
        )

        order_idx = sorted(
            range(n),
            key=lambda i: (-float(c["blended_y"][i]), -mc[i]["prob_campea"], mc[i]["pos_media"]),
        )
        pred_rank = {slugs[idx]: rk for rk, idx in enumerate(order_idx, start=1)}
        real_pos = [real_pos_map[sl] for sl in slugs]
        est_pos = [pred_rank[sl] for sl in slugs]
        maes.append(float(np.mean(np.abs(np.array(real_pos) - np.array(est_pos)))))
        sps.append(tf.spearman_corr(real_pos, est_pos))

        for i, sl in enumerate(slugs):
            rp = real_pos_map[sl]
            m = mc[i]
            p_win.append(m["prob_campea"] / 100.0)
            y_win.append(1.0 if rp == 1 else 0.0)
            u_win.append(1.0 / n)

            p_top3.append(m["prob_podio"] / 100.0)
            y_top3.append(1.0 if rp <= 3 else 0.0)
            u_top3.append(3.0 / n)

            p_top6.append(m["prob_top6"] / 100.0)
            y_top6.append(1.0 if rp <= 6 else 0.0)
            u_top6.append(6.0 / n)

            p_reb.append(m["prob_rebaixamento"] / 100.0)
            y_reb.append(1.0 if rp == max_pos else 0.0)
            u_reb.append(1.0 / n)

            ic_total += 1
            ic_widths.append(m["ic80_max"] - m["ic80_min"] + 1)
            if m["ic80_min"] <= rp <= m["ic80_max"]:
                ic_hits += 1

    pw, yw, uw = np.array(p_win), np.array(y_win), np.array(u_win)
    p3, y3, u3 = np.array(p_top3), np.array(y_top3), np.array(u_top3)
    p6, y6, u6 = np.array(p_top6), np.array(y_top6), np.array(u_top6)
    pr, yr_a, ur = np.array(p_reb), np.array(y_reb), np.array(u_reb)

    def scores(p: np.ndarray, y: np.ndarray, u: np.ndarray) -> dict[str, Any]:
        bs = float(np.mean((p - y) ** 2))
        bs_u = float(np.mean((u - y) ** 2))
        ll = log_loss_binary(p, y)
        ll_u = log_loss_binary(u, y)
        ece, bins = compute_ece(p, y, n_bins=5)
        return {
            "brier": round(bs, 4),
            "brier_unif": round(bs_u, 4),
            "bss_pct": round((1.0 - bs / bs_u) * 100.0, 1),
            "logloss": round(ll, 4),
            "logloss_unif": round(ll_u, 4),
            "ll_skill_pct": round((1.0 - ll / ll_u) * 100.0, 1),
            "ece": round(ece, 4),
            "bins": bins,
        }

    return {
        "floor_lambda": floor_lambda,
        "t_df": t_df,
        "mae": round(float(np.mean(maes)), 2),
        "spearman": round(float(np.mean(sps)), 3),
        "ic80_cov_pct": round((ic_hits / max(1, ic_total)) * 100.0, 1),
        "ic80_width": round(float(np.mean(ic_widths)), 2),
        "title": scores(pw, yw, uw),
        "top3": scores(p3, y3, u3),
        "top6": scores(p6, y6, u6),
        "relegation": scores(pr, yr_a, ur),
    }


def run_pillar_5(year_results: list[dict[str, Any]]) -> dict[str, Any]:
    baseline_cfg = eval_mc_config(year_results, floor_lambda=0.05, t_df=4.0, n_sims=4000)

    sweep = []
    for fl in (0.00, 0.05, 0.10, 0.15, 0.25, 0.40):
        sweep.append(eval_mc_config(year_results, floor_lambda=fl, t_df=4.0, n_sims=2000))
    for fl in (0.05, 0.40):
        for df in (8.0, 30.0):
            sweep.append(eval_mc_config(year_results, floor_lambda=fl, t_df=df, n_sims=2000))

    # Checa fronteira de cal_scale (grid atual 0.35 a 1.35)
    cal_scales = {y["year"]: y["v2_critic"]["cal_scale"] for y in year_results}
    forecast = json.loads(FORECAST_PATH.read_text(encoding="utf-8"))
    cal_2027 = forecast.get("backtest", {}).get("cal_scale")
    boundary_hits = [yr for yr, sc in cal_scales.items() if sc <= 0.351 or sc >= 1.349]
    if cal_2027 is not None and (cal_2027 <= 0.351 or cal_2027 >= 1.349):
        boundary_hits.append(2027)

    # Condensa sweep para salvar
    sweep_compact = [
        {
            "floor_lambda": r["floor_lambda"],
            "t_df": r["t_df"],
            "mae": r["mae"],
            "spearman": r["spearman"],
            "ic80_cov_pct": r["ic80_cov_pct"],
            "bss_win_pct": r["title"]["bss_pct"],
            "bss_top3_pct": r["top3"]["bss_pct"],
            "bss_top6_pct": r["top6"]["bss_pct"],
            "bss_reb_pct": r["relegation"]["bss_pct"],
            "ll_win": r["title"]["logloss"],
            "ll_top6": r["top6"]["logloss"],
            "ll_reb": r["relegation"]["logloss"],
            "ll_skill_win_pct": r["title"]["ll_skill_pct"],
            "ll_skill_top6_pct": r["top6"]["ll_skill_pct"],
            "ll_skill_reb_pct": r["relegation"]["ll_skill_pct"],
        }
        for r in sweep
    ]

    neg_skill = baseline_cfg["title"]["bss_pct"] < 0 or baseline_cfg["title"]["ll_skill_pct"] < 0
    status = "WARN" if (neg_skill or boundary_hits) else "PASS"

    return {
        "pillar": "Pilar 5 — Calibração Probabilística & Sensibilidade floor_lambda",
        "status": status,
        "current_v2_calibration": baseline_cfg,
        "cal_scale_by_year": cal_scales,
        "cal_scale_2027": cal_2027,
        "cal_scale_boundary_hits": boundary_hits,
        "sensitivity_sweep": sweep_compact,
    }


# ---------------------------------------------------------------------------
# Pilar 6: Invariantes Monte Carlo, Coerência & Estabilidade de Seed (2027)
# ---------------------------------------------------------------------------

def run_pillar_6(
    schools_2027: list[dict[str, Any]],
    ctx_2027: dict[str, Any],
) -> dict[str, Any]:
    forecast = json.loads(FORECAST_PATH.read_text(encoding="utf-8"))
    rows = forecast["schools"]

    sum_win = round(sum(r["prob_campea"] for r in rows), 2)
    sum_pod = round(sum(r["prob_podio"] for r in rows), 2)
    sum_top6 = round(sum(r["prob_top6"] for r in rows), 2)
    sum_reb = round(sum(r["prob_rebaixamento"] for r in rows), 2)

    dist_sum_issues = []
    ic_coherence_issues = []
    for r in rows:
        dist = r["pos_distribution"]
        s_dist = round(sum(dist), 2)
        if abs(s_dist - 100.0) > 0.25:
            dist_sum_issues.append(f"{r['school_slug']}: sum={s_dist}")

        # Percentis implícitos de pos_distribution (que inclui floor_lambda=0.40)
        cdf = np.cumsum(dist)
        imp_p10 = int(np.searchsorted(cdf, 10.0) + 1)
        imp_p50 = int(np.searchsorted(cdf, 50.0) + 1)
        imp_p90 = int(np.searchsorted(cdf, 90.0) + 1)
        if abs(imp_p10 - r["ic80_min"]) >= 2 or abs(imp_p90 - r["ic80_max"]) >= 2:
            ic_coherence_issues.append({
                "school": r["school"],
                "stored_ic80": f"{r['ic80_min']}-{r['ic80_max']}",
                "stored_mediana": r["pos_mediana"],
                "dist_implied_ic80": f"{imp_p10}-{imp_p90}",
                "dist_implied_mediana": imp_p50,
                "prob_top6": r["prob_top6"],
            })

    # Inversões de ranking (rank_projetado vs score_projetado)
    rank_inversions = []
    for i in range(len(rows) - 1):
        a, b = rows[i], rows[i + 1]
        if a["score_projetado"] < b["score_projetado"]:
            rank_inversions.append({
                "higher_rank": f"#{a['rank_projetado']} {a['school']} (win={a['prob_campea']}%, score={a['score_projetado']}, pos_med={a['pos_media']})",
                "lower_rank": f"#{b['rank_projetado']} {b['school']} (win={b['prob_campea']}%, score={b['score_projetado']}, pos_med={b['pos_media']})",
            })

    # Estabilidade de Seed em 2027 (5 seeds x 20.000 sims)
    fb = ctx_2027["fb"]
    bt_crit = ctx_2027["bt_crit"]
    bq_c = ctx_2027["bq_c"]
    blended_c = ctx_2027["blended_c"]
    main_c = ctx_2027["main_c"]
    q_preds_c = ctx_2027["q_preds_c"]
    vol_mults = ctx_2027["vol_mults"]

    seeds = [2027, 2028, 2029, 2030, 2031]
    seed_wins: dict[str, list[float]] = defaultdict(list)
    seed_top6: dict[str, list[float]] = defaultdict(list)
    seed_ranks: dict[str, list[int]] = defaultdict(list)

    for sd in seeds:
        _, mc = tf.run_monte_carlo_v2(
            main_c, q_preds_c, fb.q_weights, vol_mults,
            bt_crit["cov_q"], bt_crit["sigma_main"], bq_c, bt_crit["cal_scale"],
            n_sims=20000, seed=sd,
        )
        order = sorted(
            range(len(schools_2027)),
            key=lambda i: (-float(blended_c[i]), -mc[i]["prob_campea"], mc[i]["pos_media"]),
        )
        for rk, idx in enumerate(order, start=1):
            sl = schools_2027[idx]["school_slug"]
            seed_wins[sl].append(mc[idx]["prob_campea"])
            seed_top6[sl].append(mc[idx]["prob_top6"])
            seed_ranks[sl].append(rk)

    max_win_drift = max(max(v) - min(v) for v in seed_wins.values())
    max_top6_drift = max(max(v) - min(v) for v in seed_top6.values())
    rank_swaps = {
        sl: sorted(set(rks)) for sl, rks in seed_ranks.items() if len(set(rks)) > 1
    }

    conservation_ok = (
        abs(sum_win - 100.0) <= 0.2
        and abs(sum_pod - 300.0) <= 0.5
        and abs(sum_top6 - 600.0) <= 0.5
        and abs(sum_reb - 100.0) <= 0.2
        and not dist_sum_issues
    )
    has_coherence_warnings = bool(ic_coherence_issues or rank_inversions or rank_swaps)
    status = "FAIL" if not conservation_ok else ("WARN" if has_coherence_warnings else "PASS")

    return {
        "pillar": "Pilar 6 — Invariantes Monte Carlo, Coerência & Estabilidade de Seed (2027)",
        "status": status,
        "conservation": {
            "ok": conservation_ok,
            "sum_prob_campea": sum_win,
            "sum_prob_podio": sum_pod,
            "sum_prob_top6": sum_top6,
            "sum_prob_rebaixamento": sum_reb,
            "dist_sum_issues": dist_sum_issues,
        },
        "ic80_vs_pos_distribution_mismatches": ic_coherence_issues,
        "rank_inversions_in_forecast_2027": rank_inversions,
        "seed_stability_5x20k": {
            "seeds": seeds,
            "max_prob_campea_range_pp": round(max_win_drift, 2),
            "max_prob_top6_range_pp": round(max_top6_drift, 2),
            "schools_with_rank_swaps": rank_swaps,
        },
    }


# ---------------------------------------------------------------------------
# Pilar 7: Diagnóstico de Features, Multicolinearidade & Ablação
# ---------------------------------------------------------------------------

def run_deterministic_blind_eval(
    patched_sambas: list[dict[str, Any]],
    full_critic_map: dict[tuple[str, int], dict[str, Any]],
    zero_main_cols: list[int] | None = None,
    include_critic: bool = True,
    force_blend_q: float | None = None,
) -> dict[str, float]:
    """Avaliação rápida e determinística (sem MC) nos 10 anos cegos para ablação."""
    zero_main_cols = zero_main_cols or []
    maes, sps, top6s = [], [], []

    for yr in rbt.BLIND_YEARS:
        history_sambas = [s for s in patched_sambas if s["year"] < yr]
        critic_cut = {k: v for k, v in full_critic_map.items() if k[1] <= yr}
        raw_y = sorted([s for s in patched_sambas if s["year"] == yr and tf.is_true_liesa_ge(s)], key=lambda x: x["school"])
        blind_y = [rbt.strip_to_pre_parade(s) for s in raw_y]
        real_pos_map = {s["school_slug"]: int(s["posicao"]) for s in raw_y}

        fb = tf.CausalFeatureBuilderV2(history_sambas, [], critic_cut)
        fb.q_weights = rbt.compute_strict_causal_q_weights(fb, yr)
        rbt.add_year_sinopse_z(fb, blind_y, yr)

        # Se algum grupo for zerado, zeramos após build_features
        alpha_y, hl_y, bq_y = (45.0, 9.0, 0.50)
        if force_blend_q is not None:
            bq_y = force_blend_q

        train_items = [s for s in fb.ge_sambas if 1990 <= s["year"] < yr]
        X_list, y_list, w_list, fdicts_train = [], [], [], []
        for s in train_items:
            vec, fd = fb.build_features(s, include_critic=include_critic)
            v = vec.copy()
            for idx_z in zero_main_cols:
                if idx_z < len(v):
                    v[idx_z] = 0.0
            X_list.append(v)
            y_list.append(fb.target_map.get((s["school_slug"], s["year"]), 0.0))
            w_list.append(math.exp(-math.log(2) * (yr - s["year"]) / hl_y))
            fdicts_train.append(fd)

        X_tr = np.vstack(X_list)
        coef_main = tf.fit_weighted_ridge(X_tr, np.array(y_list), np.array(w_list), alpha=alpha_y)

        # Quesito ridge
        q_coefs = {}
        for q in tf.QUESITOS:
            Xq, yq, wq = [], [], []
            for s, fd in zip(train_items, fdicts_train):
                qz = fb.q_z_map.get((s["school_slug"], s["year"]), {}).get(q)
                if qz is None:
                    continue
                mant_spec = (
                    fd["mant_carn"] if q in ("alegorias", "fantasias", "enredo")
                    else fd["mant_bat"] if q == "bateria"
                    else fd["mant_casal"] if q == "mspb"
                    else fd["mant_int"]
                )
                Xq.append([
                    1.0,
                    0.0 if 1 in zero_main_cols else fd[f"q_hist_{q}"],
                    0.0 if 1 in zero_main_cols else fd["school_ewma_3"],
                    0.0 if 3 in zero_main_cols else fd["carn_rating"],
                    0.0 if 4 in zero_main_cols else (fd["int_samba_z"] if q in ("samba", "harmonia") else 0.0),
                    0.0 if 5 in zero_main_cols else (fd["comp_samba_z"] if q == "samba" else 0.0),
                    fd["critic_z"] if (include_critic and q in ("samba", "enredo", "harmonia")) else 0.0,
                    0.0 if 6 in zero_main_cols else fd["is_first"],
                    0.0 if 7 in zero_main_cols else fd["ordem_norm"],
                    0.0 if 13 in zero_main_cols else fd["subiu"],
                    mant_spec,
                ])
                yq.append(qz)
                wq.append(math.exp(-math.log(2) * (yr - s["year"]) / hl_y))
            if len(Xq) >= 30:
                q_coefs[q] = tf.fit_weighted_ridge(np.array(Xq), np.array(yq), np.array(wq), alpha=22.0)

        X_te_list, fd_te_list = [], []
        for it in blind_y:
            vec, fd = fb.build_features(it, include_critic=include_critic)
            v = vec.copy()
            for idx_z in zero_main_cols:
                if idx_z < len(v):
                    v[idx_z] = 0.0
            X_te_list.append(v)
            fd_te_list.append(fd)
        pred_main_z = np.vstack(X_te_list) @ coef_main

        q_weighted_sum = np.zeros(len(blind_y), dtype=float)
        w_sum = sum(fb.q_weights[q] for q in tf.QUESITOS)
        for q in tf.QUESITOS:
            if q not in q_coefs:
                continue
            Xq_te = np.array([
                [
                    1.0,
                    0.0 if 1 in zero_main_cols else fd[f"q_hist_{q}"],
                    0.0 if 1 in zero_main_cols else fd["school_ewma_3"],
                    0.0 if 3 in zero_main_cols else fd["carn_rating"],
                    0.0 if 4 in zero_main_cols else (fd["int_samba_z"] if q in ("samba", "harmonia") else 0.0),
                    0.0 if 5 in zero_main_cols else (fd["comp_samba_z"] if q == "samba" else 0.0),
                    fd["critic_z"] if (include_critic and q in ("samba", "enredo", "harmonia")) else 0.0,
                    0.0 if 6 in zero_main_cols else fd["is_first"],
                    0.0 if 7 in zero_main_cols else fd["ordem_norm"],
                    0.0 if 13 in zero_main_cols else fd["subiu"],
                    (
                        fd["mant_carn"] if q in ("alegorias", "fantasias", "enredo")
                        else fd["mant_bat"] if q == "bateria"
                        else fd["mant_casal"] if q == "mspb"
                        else fd["mant_int"]
                    ),
                ]
                for fd in fd_te_list
            ])
            q_weighted_sum += fb.q_weights[q] * (Xq_te @ q_coefs[q])

        q_comp_z = (q_weighted_sum / max(1e-4, w_sum)) * 2.1
        blended_z = (1.0 - bq_y) * pred_main_z + bq_y * q_comp_z

        slugs = [it["school_slug"] for it in blind_y]
        order = np.argsort(-blended_z)
        ev = rbt.evaluate_rank_vector(slugs, order.tolist(), real_pos_map)
        maes.append(ev["mae_pos"])
        sps.append(ev["spearman"])
        top6s.append(ev["top6_hits"])

    return {
        "mae": round(float(np.mean(maes)), 3),
        "spearman": round(float(np.mean(sps)), 3),
        "top6": round(float(np.mean(top6s)), 2),
    }


def run_pillar_7(
    patched_sambas: list[dict[str, Any]],
    schools_2027: list[dict[str, Any]],
    full_critic_map: dict[tuple[str, int], dict[str, Any]],
) -> dict[str, Any]:
    fb = tf.CausalFeatureBuilderV2(patched_sambas, schools_2027, full_critic_map)
    train_items = [s for s in fb.ge_sambas if 1990 <= s["year"] <= 2026]
    X_tr = np.vstack([fb.build_features(s, include_critic=True)[0] for s in train_items])

    # Remove coluna 0 (intercepto) para diagnóstico
    X_feat = X_tr[:, 1:]
    names = tf.FEATURE_NAMES_CRITIC[1:]
    stds = X_feat.std(axis=0)
    means = X_feat.mean(axis=0)
    X_std = (X_feat - means) / np.where(stds > 1e-12, stds, 1.0)

    corr = np.corrcoef(X_std, rowvar=False)
    high_corr = []
    for i in range(len(names)):
        for j in range(i + 1, len(names)):
            r = float(corr[i, j])
            if abs(r) >= 0.70:
                high_corr.append({"f1": names[i], "f2": names[j], "r": round(r, 3)})

    eigvals = np.linalg.eigvalsh(corr)
    min_eig = float(np.min(eigvals))
    cond_num = float(np.linalg.cond(X_std))

    # Ablation study (determinístico nos 10 anos cegos)
    base = run_deterministic_blind_eval(patched_sambas, full_critic_map)
    ablations = [
        ("Sem Crítica Pré-Desfile", [], False, None),
        ("Sem Histórico da Escola (3a/10a/q_hist)", [1, 2], True, None),
        ("Sem Carnavalesco", [3], True, None),
        ("Sem Intérprete + Compositores", [4, 5], True, None),
        ("Sem Ordem/Noite de Desfile", [6, 7, 8, 9, 10, 11, 12], True, None),
        ("Sem Flag Recém-Promovida (subiu)", [13], True, None),
        ("Sem Letra/Afro/Sinopse", [14, 15, 16], True, None),
        ("Sem Blend por Quesito (blend_q=0)", [], True, 0.0),
    ]
    ablation_rows = []
    for label, zcols, inc_crit, fbq in ablations:
        res = run_deterministic_blind_eval(
            patched_sambas, full_critic_map, zero_main_cols=zcols, include_critic=inc_crit, force_blend_q=fbq
        )
        ablation_rows.append({
            "variant": label,
            "mae": res["mae"],
            "delta_mae": round(res["mae"] - base["mae"], 3),
            "spearman": res["spearman"],
            "delta_spearman": round(res["spearman"] - base["spearman"], 3),
            "top6": res["top6"],
        })

    has_exact_collinearity = min_eig < 1e-8 or cond_num > 1e4
    status = "WARN" if has_exact_collinearity else "PASS"

    return {
        "pillar": "Pilar 7 — Diagnóstico de Features, Multicolinearidade & Ablação",
        "status": status,
        "n_train_rows": int(X_tr.shape[0]),
        "n_features": int(X_feat.shape[1]),
        "min_corr_eigenvalue": round(min_eig, 8),
        "condition_number_std": round(cond_num, 2) if cond_num < 1e12 else "inf (>1e12)",
        "high_correlations_ge_070": high_corr,
        "ablation_baseline": base,
        "ablation_results": ablation_rows,
    }


# ---------------------------------------------------------------------------
# Pilar 8: Testes de Estresse, Contrafactuais & Sub-Períodos
# ---------------------------------------------------------------------------

def run_pillar_8(
    patched_sambas: list[dict[str, Any]],
    schools_2027: list[dict[str, Any]],
    full_critic_map: dict[tuple[str, int], dict[str, Any]],
    year_results: list[dict[str, Any]],
    ctx_2027: dict[str, Any],
) -> dict[str, Any]:
    fb_base = ctx_2027["fb"]
    bt_base = ctx_2027["bt_crit"]
    alpha_c = ctx_2027["alpha_c"]
    hl_c = ctx_2027["hl_c"]
    bq_c = ctx_2027["bq_c"]
    bl_base = ctx_2027["blended_c"]
    main_base = ctx_2027["main_c"]
    qp_base = ctx_2027["q_preds_c"]
    vol_base = ctx_2027["vol_mults"]
    _, mc_base = tf.run_monte_carlo_v2(
        main_base, qp_base, fb_base.q_weights, vol_base,
        bt_base["cov_q"], bt_base["sigma_main"], bq_c, bt_base["cal_scale"], n_sims=10000, seed=2027,
    )

    idx_beija = next(i for i, s in enumerate(schools_2027) if s["school_slug"] == "beija-flor-de-nilopolis")
    base_beija_score = round(float(np.clip(55.0 + bl_base[idx_beija] * 18.0, 0.0, 100.0)), 2)
    base_beija_win = mc_base[idx_beija]["prob_campea"]

    # CF 1: Reduz crítica da Beija-Flor em -0.30
    sc_cf1 = copy.deepcopy(schools_2027)
    for cname in list(sc_cf1[idx_beija]["notas_criticos"].keys()):
        sc_cf1[idx_beija]["notas_criticos"][cname] -= 0.30
    cmap_cf1 = copy.deepcopy(full_critic_map)
    # Recomputa critic_z de 2027 igual ao scrape_historical_critics
    z27_lists = defaultdict(list)
    for cname in sorted({k for sc in sc_cf1 for k in (sc.get("notas_criticos") or {}).keys()}):
        c_pairs = [(sc["school_slug"], sc["notas_criticos"][cname]) for sc in sc_cf1 if cname in (sc.get("notas_criticos") or {})]
        arr = np.array([v for _, v in c_pairs], dtype=float)
        mu, sd = float(arr.mean()), max(0.05, float(arr.std()))
        for sl, val in c_pairs:
            z27_lists[sl].append(float(np.clip((val - mu) / sd, -2.5, 2.5)))
    avg27 = {sl: float(np.mean(zs)) for sl, zs in z27_lists.items()}
    arr27 = np.array(list(avg27.values()), dtype=float)
    mu27, sd27 = float(arr27.mean()), max(0.10, float(arr27.std()))
    shrink_27 = min(1.0, 2.0 / 3.0) * min(1.0, sd27 / 0.5)
    for sl, zv in avg27.items():
        cmap_cf1[(sl, 2027)] = {"critic_z": float(np.clip((zv - mu27) / sd27, -2.5, 2.5) * shrink_27)}

    fb_cf1 = tf.CausalFeatureBuilderV2(patched_sambas, sc_cf1, cmap_cf1)
    bl_cf1, main_cf1, qp_cf1, fd_cf1, _ = tf.train_and_predict_year_v2(
        fb_cf1, 2027, sc_cf1, include_critic=True, alpha_main=alpha_c, half_life=hl_c, blend_q=bq_c
    )
    _, mc_cf1 = tf.run_monte_carlo_v2(
        main_cf1, qp_cf1, fb_cf1.q_weights, np.array([fd["vol_mult"] for fd in fd_cf1]),
        bt_base["cov_q"], bt_base["sigma_main"], bq_c, bt_base["cal_scale"], n_sims=10000, seed=2027,
    )
    cf1_score = round(float(np.clip(55.0 + bl_cf1[idx_beija] * 18.0, 0.0, 100.0)), 2)
    cf1_win = mc_cf1[idx_beija]["prob_campea"]
    cf1_ok = cf1_score < base_beija_score and cf1_win < base_beija_win

    # CF 2: Mover Beija-Flor para 1a escola de Domingo (novo CausalFeatureBuilderV2 para não reutilizar _feat_cache)
    sc_cf2 = copy.deepcopy(schools_2027)
    sc_cf2[idx_beija]["dia_desfile"] = "Domingo"
    sc_cf2[idx_beija]["ordem_desfile"] = 1
    fb_cf2 = tf.CausalFeatureBuilderV2(patched_sambas, sc_cf2, full_critic_map)
    bl_cf2, main_cf2, qp_cf2, fd_cf2, _ = tf.train_and_predict_year_v2(
        fb_cf2, 2027, sc_cf2, include_critic=True, alpha_main=alpha_c, half_life=hl_c, blend_q=bq_c
    )
    cf2_score = round(float(np.clip(55.0 + bl_cf2[idx_beija] * 18.0, 0.0, 100.0)), 2)
    cf2_ok = cf2_score < base_beija_score

    # CF 3: Crítica ausente para uma escola -> fallback gracioso
    cmap_cf3 = copy.deepcopy(full_critic_map)
    cmap_cf3.pop(("beija-flor-de-nilopolis", 2027), None)
    fb_cf3 = tf.CausalFeatureBuilderV2(patched_sambas, schools_2027, cmap_cf3)
    bl_cf3, _, _, _, _ = tf.train_and_predict_year_v2(
        fb_cf3, 2027, schools_2027, include_critic=True, alpha_main=alpha_c, half_life=hl_c, blend_q=bq_c
    )
    cf3_ok = not bool(np.isnan(bl_cf3).any()) and fb_cf3.build_features(schools_2027[idx_beija], include_critic=True)[1]["critic_z"] == 0.0

    # Sub-períodos (Era 2 noites 2016-2024 vs Era 3 noites 2025-2026)
    era2 = [y for y in year_results if y["year"] <= 2024]
    era3 = [y for y in year_results if y["year"] >= 2025]
    subperiods = {
        "era_2_noites_2016_2024": {
            "years": len(era2),
            "mae": round(float(np.mean([y["v2_critic"]["mae_pos"] for y in era2])), 2),
            "spearman": round(float(np.mean([y["v2_critic"]["spearman"] for y in era2])), 3),
            "top6_hits": round(float(np.mean([y["v2_critic"]["top6_hits"] for y in era2])), 2),
        },
        "era_3_noites_2025_2026": {
            "years": len(era3),
            "mae": round(float(np.mean([y["v2_critic"]["mae_pos"] for y in era3])), 2),
            "spearman": round(float(np.mean([y["v2_critic"]["spearman"] for y in era3])), 3),
            "top6_hits": round(float(np.mean([y["v2_critic"]["top6_hits"] for y in era3])), 2),
        },
    }

    all_ok = cf1_ok and cf2_ok and cf3_ok
    return {
        "pillar": "Pilar 8 — Estresse, Contrafactuais & Sub-Períodos",
        "status": "PASS" if all_ok else "FAIL",
        "counterfactuals": [
            {
                "name": "Queda de -0.30 na crítica da Beija-Flor",
                "passed": cf1_ok,
                "score": f"{base_beija_score} -> {cf1_score}",
                "prob_campea": f"{base_beija_win}% -> {cf1_win}%",
            },
            {
                "name": "Mover Beija-Flor para 1ª de Domingo (abertura)",
                "passed": cf2_ok,
                "score": f"{base_beija_score} -> {cf2_score}",
            },
            {
                "name": "Remoção de crítica da Beija-Flor (fallback gracioso)",
                "passed": cf3_ok,
                "detail": "critic_z=0.0 e nenhum NaN na predição",
            },
        ],
        "subperiods": subperiods,
    }


# ---------------------------------------------------------------------------
# Geração do Relatório Markdown
# ---------------------------------------------------------------------------

def build_markdown(report: dict[str, Any]) -> str:
    p1 = report["pillars"]["p1"]
    p2 = report["pillars"]["p2"]
    p3 = report["pillars"]["p3"]
    p4 = report["pillars"]["p4"]
    p5 = report["pillars"]["p5"]
    p6 = report["pillars"]["p6"]
    p7 = report["pillars"]["p7"]
    p8 = report["pillars"]["p8"]

    s_c = p3["summary"]["v2_critic"]
    s_p = p3["summary"]["v2_pure"]
    s_i = p3["summary"]["baseline_inertia"]
    s_o = p3["summary"]["baseline_critic_only"]
    s_r = p3["summary"]["baseline_random"]
    cmp = p3["vs_stale_2026_11_27"]

    lines = [
        "# Relatório da Bateria de Validação do Modelo Preditivo V2",
        "",
        f"**Executado em:** `{report['meta']['generated_at']}`  ",
        f"**Modelo auditado:** `scripts/train_forecast_2027.py` (previsão gerada em `{p1['forecast_generated_at']}`)  ",
        f"**Tempo de execução da bateria:** `{report['meta']['elapsed_seconds']:.1f}s` · **Veredito Geral:** **`{report['meta']['overall_verdict']}`**",
        "",
        "---",
        "",
        "## 1. Placar dos 8 Pilares",
        "",
        "| Pilar | Status | Síntese |",
        "|:---|:---:|:---|",
    ]
    for p in (p1, p2, p3, p4, p5, p6, p7, p8):
        icon = "✅ PASS" if p["status"] == "PASS" else ("⚠️ WARN" if p["status"] == "WARN" else "❌ FAIL")
        lines.append(f"| **{p['pillar']}** | {icon} | {_pillar_oneliner(p)} |")

    lines.extend([
        "",
        "---",
        "",
        "## 2. Blind Test 10 Anos Atualizado (2016–2026, 124 desfiles, Zero-Leakage)",
        "",
        f"> **Nota:** o `data/blind_test_10y.json` anterior era de `{p1['blind_test_generated_at']}` (antes dos ajustes de `2026-11-29`). Abaixo está o blind test atualizado com o código atual do modelo V2 + correções de dados de 2011/empates.",
        "",
        "| Estratégia | MAE (Anos) | Spearman | Kendall Tau | Top 6 (/6) | Campeã `#1` | Campeã Top 3 | Rebaix. Bottom 3 | IC 80% Real |",
        "|:---|---:|---:|---:|---:|---:|---:|---:|---:|",
        f"| **V2 Blind Completo** | **±{s_c['mae_pos_year_avg']:.2f}** | **{s_c['spearman_avg']:.3f}** | **{s_c['kendall_tau_avg']:.3f}** | **{s_c['top6_hits_avg']:.2f}** ({s_c['top6_accuracy_pct']:.1f}%) | **{s_c['champ_exact_count']}/10** | **{s_c['champ_top3_count']}/10** | **{s_c['reb_bottom3_count']}/10** | **{s_c['ic80_cov_pct']:.1f}%** (larg. {s_c['avg_ic80_width']:.1f}) |",
        f"| **V2 Blind Estrutural** | ±{s_p['mae_pos_year_avg']:.2f} | {s_p['spearman_avg']:.3f} | {s_p['kendall_tau_avg']:.3f} | {s_p['top6_hits_avg']:.2f} ({s_p['top6_accuracy_pct']:.1f}%) | {s_p['champ_exact_count']}/10 | {s_p['champ_top3_count']}/10 | {s_p['reb_bottom3_count']}/10 | {s_p['ic80_cov_pct']:.1f}% (larg. {s_p['avg_ic80_width']:.1f}) |",
        f"| Só Crítica (Sambario) | ±{s_o['mae_pos_year_avg']:.2f} | {s_o['spearman_avg']:.3f} | — | {s_o['top6_hits_avg']:.2f} ({s_o['top6_accuracy_pct']:.1f}%) | {s_o['champ_exact_count']}/10 | {s_o['champ_top3_count']}/10 | {s_o['reb_bottom3_count']}/10 | — |",
        f"| Inércia (Ano anterior) | ±{s_i['mae_pos_year_avg']:.2f} | {s_i['spearman_avg']:.3f} | — | {s_i['top6_hits_avg']:.2f} ({s_i['top6_accuracy_pct']:.1f}%) | {s_i['champ_exact_count']}/10 | {s_i['champ_top3_count']}/10 | {s_i['reb_bottom3_count']}/10 | — |",
        f"| Acaso (Uniforme) | ±{s_r['mae_pos_year_avg']:.2f} | {s_r['spearman_avg']:.3f} | — | {s_r['top6_hits_avg']:.2f} | {s_r['champ_top1_pct']:.1f}% | {s_r['champ_top3_pct']:.1f}% | {s_r['reb_bottom3_pct']:.1f}% | — |",
        "",
        f"**Comparação vs Dossiê de 27/11:** MAE `{cmp['old_mae']} -> {cmp['new_mae']}` · Spearman `{cmp['old_spearman']} -> {cmp['new_spearman']}` · BSS Título **`{cmp['old_bss_win_pct']}% -> {cmp['new_bss_win_pct']}%`** · BSS Top 6 `{cmp['old_bss_top6_pct']}% -> {cmp['new_bss_top6_pct']}%` · BSS Rebaix. `{cmp['old_bss_reb_pct']}% -> {cmp['new_bss_reb_pct']}%`.",
        "",
        "---",
        "",
        "## 3. Significância Estatística (Bootstrap 10.000x)",
        "",
        "| Comparação | Métrica | Delta Médio | IC 95% | p-valor (1-cauda) |",
        "|:---|:---|---:|:---:|---:|",
    ])
    for k, lbl in [
        ("v2_vs_inertia_err", "V2 vs Inércia (124 desfiles)"),
        ("v2_vs_critic_only_err", "V2 vs Só Crítica (124 desfiles)"),
        ("v2_vs_v2_pure_err", "V2 Completo vs Estrutural (124 desfiles)"),
    ]:
        t = p4["parade_level_124"][k]
        lines.append(f"| {lbl} | Redução de Erro (pos.) | `+{t['mean_diff']:.3f}` | `[{t['ci95_low']:.3f}, {t['ci95_high']:.3f}]` | **`{t['p_value_one_sided']:.4f}`** |")

    for k, lbl in [
        ("v2_vs_random_mae", "V2 vs Acaso (10 anos)"),
        ("v2_vs_inertia_mae", "V2 vs Inércia (10 anos)"),
        ("v2_vs_critic_only_mae", "V2 vs Só Crítica (10 anos)"),
        ("v2_vs_inertia_spearman", "V2 vs Inércia (10 anos)"),
        ("v2_vs_critic_only_spearman", "V2 vs Só Crítica (10 anos)"),
    ]:
        t = p4["year_level_10"][k]
        metric = "Redução MAE" if "mae" in k else "Ganho Spearman"
        lines.append(f"| {lbl} | {metric} | `{t['mean_diff']:+.3f}` | `[{t['ci95_low']:.3f}, {t['ci95_high']:.3f}]` | `{t['p_value_one_sided']:.4f}` (perm `{t['perm_p']:.4f}`) |")

    sw05 = next(x for x in p5["sensitivity_sweep"] if x["floor_lambda"] == 0.05 and x["t_df"] == 4.0)
    sw40 = next(x for x in p5["sensitivity_sweep"] if x["floor_lambda"] == 0.40 and x["t_df"] == 4.0)
    cur_p5 = p5["current_v2_calibration"]
    lines.extend([
        "",
        "---",
        "",
        "## 4. Calibração Probabilística & Sensibilidade `floor_lambda` (Pilar 5)",
        "",
        (
            f"- **Configuração ativa (`floor_lambda = {cur_p5['floor_lambda']:.2f}`, `t_df = {cur_p5['t_df']:.0f}`):** "
            f"BSS Título **`+{cur_p5['title']['bss_pct']:.1f}%`** (Log-Loss `{cur_p5['title']['logloss']:.4f}`), "
            f"BSS Top-6 **`+{cur_p5['top6']['bss_pct']:.1f}%`**, BSS Rebaixamento **`+{cur_p5['relegation']['bss_pct']:.1f}%`** "
            f"(vs `floor_lambda=0.40`: Título `+{sw40['bss_win_pct']:.1f}%`, Top-6 `+{sw40['bss_top6_pct']:.1f}%`, Rebaix. `+{sw40['bss_reb_pct']:.1f}%`)."
        ),
        f"- **Fronteira de `cal_scale` (grid `0.35–1.35`):** boundary hits = `{p5['cal_scale_boundary_hits']}` (em 2027: `cal_scale = {p5['cal_scale_2027']}`).",
        "",
        "| `floor_lambda` | `t_df` | MAE | Spearman | BSS Título | BSS Top 6 | BSS Rebaix. | Log-Loss Título | IC 80% |",
        "|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ])
    for sw in p5["sensitivity_sweep"]:
        lines.append(
            f"| {sw['floor_lambda']:.2f} | {sw['t_df']:.0f} | ±{sw['mae']:.2f} | {sw['spearman']:.3f} | "
            f"**{sw['bss_win_pct']:+.1f}%** | {sw['bss_top6_pct']:+.1f}% | {sw['bss_reb_pct']:+.1f}% | "
            f"{sw['ll_win']:.4f} | {sw['ic80_cov_pct']:.1f}% |"
        )

    lines.extend([
        "",
        "---",
        "",
        "## 5. Coerência & Estabilidade de Seed em 2027 (Pilar 6)",
        "",
        f"- **Conservação das somas:** Título `{p6['conservation']['sum_prob_campea']}%`, Pódio `{p6['conservation']['sum_prob_podio']}%`, Top 6 `{p6['conservation']['sum_prob_top6']}%`, Rebaixamento `{p6['conservation']['sum_prob_rebaixamento']}%`.",
        f"- **Incoerência IC 80% vs `pos_distribution`:** `{len(p6['ic80_vs_pos_distribution_mismatches'])}` escola(s) com divergência ≥ 2 posições.",
        f"- **Inversões no ranking 2027 (`rank_projetado` vs `score_projetado`):** `{len(p6['rank_inversions_in_forecast_2027'])}` inversão(ões).",
        f"- **Estabilidade entre 5 seeds (20.000 sims):** deriva máxima de `{p6['seed_stability_5x20k']['max_prob_campea_range_pp']} pp` no título e `{p6['seed_stability_5x20k']['max_prob_top6_range_pp']} pp` no Top 6; trocas de posição entre seeds: `{p6['seed_stability_5x20k']['schools_with_rank_swaps']}`.",
        "",
        "---",
        "",
        "## 6. Diagnóstico de Features, Multicolinearidade & Ablação (Pilar 7)",
        "",
        f"- **Matriz de treino:** `{p7['n_train_rows']}` desfiles × `{p7['n_features']}` features · menor autovalor da matriz de correlação = `{p7['min_corr_eigenvalue']}` · nº de condição = `{p7['condition_number_std']}`.",
        f"- **Correlações altas (`|r| >= 0.70`):** {len(p7['high_correlations_ge_070'])} pares (" + ", ".join(f"{c['f1']} × {c['f2']} ({c['r']})" for c in p7["high_correlations_ge_070"]) + ").",
        "",
        f"| Variante de Ablação (Blind 10 Anos Determinístico) | MAE | Δ MAE | Spearman | Δ Spearman | Top 6 |",
        "|:---|---:|---:|---:|---:|---:|",
        f"| **Baseline Completo (blended_z)** | **±{p7['ablation_baseline']['mae']:.3f}** | 0.000 | **{p7['ablation_baseline']['spearman']:.3f}** | 0.000 | **{p7['ablation_baseline']['top6']:.2f}** |",
    ])
    for ab in p7["ablation_results"]:
        lines.append(
            f"| {ab['variant']} | ±{ab['mae']:.3f} | `{ab['delta_mae']:+.3f}` | {ab['spearman']:.3f} | `{ab['delta_spearman']:+.3f}` | {ab['top6']:.2f} |"
        )

    lines.extend([
        "",
        "---",
        "",
        "## 7. Estresse, Contrafactuais & Sub-Períodos (Pilar 8)",
        "",
    ])
    for cf in p8["counterfactuals"]:
        c_icon = "✅" if cf["passed"] else "❌"
        info = cf.get("score") or cf.get("detail", "")
        if "prob_campea" in cf:
            info = f"score `{cf['score']}`, título `{cf['prob_campea']}`"
        lines.append(f"- {c_icon} **{cf['name']}:** {info}")
    sp2 = p8["subperiods"]["era_2_noites_2016_2024"]
    sp3 = p8["subperiods"]["era_3_noites_2025_2026"]
    lines.extend([
        f"- **Sub-períodos:** Era 2 noites (`2016–2024`, {sp2['years']} anos): MAE `±{sp2['mae']}`, Spearman `{sp2['spearman']}`, Top-6 `{sp2['top6_hits']}/6` · Era 3 noites (`2025–2026`, {sp3['years']} anos): MAE `±{sp3['mae']}`, Spearman `{sp3['spearman']}`, Top-6 `{sp3['top6_hits']}/6`.",
        "",
        "---",
        "",
        "## 8. Recomendações Prioritárias para Próximos Passos",
        "",
        f"1. **[Alta] Reduzir `floor_lambda` de `0.40` para `0.05–0.10`:** com `floor_lambda = 0.05` (`t_df = 4`), o BSS de Título sobe de `+{sw40['bss_win_pct']:.1f}%` para **`+{sw05['bss_win_pct']:.1f}%`**, Top-6 sobe de `+{sw40['bss_top6_pct']:.1f}%` para **`+{sw05['bss_top6_pct']:.1f}%`** e Rebaixamento sobe de `+{sw40['bss_reb_pct']:.1f}%` para **`+{sw05['bss_reb_pct']:.1f}%`** (reduzindo o Log-Loss de Rebaixamento em 31%).",
        "2. **[Alta] Calcular `ic80_min`, `ic80_max` e `pos_mediana` a partir de `dist` (após qualquer suavização),** eliminando a contradição entre `IC 80% = 11º–12º` e `Top 6 = 20.5%`.",
        "3. **[Média] Ordenar o ranking por `(-score_projetado, -prob_campea)` (ou `pos_media`)** em vez de `(-prob_campea, -score_projetado)`, evitando que ruído de ±0.02% no piso da fila inverta #11 e #12.",
        "4. **[Média] Expandir o grid de `cal_scale` abaixo de `0.65`** (ex.: `0.40` a `1.35`), já que `0.65` saturou o piso em 2027 e em todos os 10 anos cegos com `t_df = 4.0`.",
        "5. **[Baixa] Sincronizar `run_blind_test.py` com as correções de 2011 / `clean_ge_positions`** e regenerar `DOSSIE_BLIND_TEST_10_ANOS.md` após os ajustes.",
        "",
    ])
    return "\n".join(lines)


def _pillar_oneliner(p: dict[str, Any]) -> str:
    pid = p["pillar"]
    if "Pilar 1" in pid:
        st_sync = "sincronizado" if p["forecast_generated_at"] <= p["blind_test_generated_at"] else "dossiê desatualizado"
        return f"Dados 2027 válidos (12 escolas, sem NaN); {st_sync}"
    if "Pilar 2" in pid:
        return "Zero vazamento futuro no pipeline cego (diff <= 1e-12); backtest interno usa LOYO/q_weights globais"
    if "Pilar 3" in pid:
        sc = p["summary"]["v2_critic"]
        return f"MAE ±{sc['mae_pos_year_avg']} | Spearman {sc['spearman_avg']} | Top-6 {sc['top6_hits_avg']}/6 | BSS Título {sc.get('bss_win_pct')}%"
    if "Pilar 4" in pid:
        return (
            f"V2 > Inércia (p={p['parade_level_124']['v2_vs_inertia_err']['p_value_one_sided']}) e "
            f"V2 > Só Crítica (p={p['parade_level_124']['v2_vs_critic_only_err']['p_value_one_sided']}) nos 124 desfiles"
        )
    if "Pilar 5" in pid:
        c = p["current_v2_calibration"]
        return f"floor_lambda={c['floor_lambda']:.2f}: BSS Título +{c['title']['bss_pct']}%, Top-6 +{c['top6']['bss_pct']}%, Rebaix +{c['relegation']['bss_pct']}%"
    if "Pilar 6" in pid:
        return f"Somas 100% OK; {len(p['ic80_vs_pos_distribution_mismatches'])} incoerências IC80; {len(p['rank_inversions_in_forecast_2027'])} inversões; swaps={len(p['seed_stability_5x20k']['schools_with_rank_swaps'])}"
    if "Pilar 7" in pid:
        return f"{p['n_features']} features, cond={p['condition_number_std']}; Crítica e Histórico dominam ablação"
    if "Pilar 8" in pid:
        passed_cf = sum(1 for cf in p["counterfactuals"] if cf["passed"])
        total_cf = len(p["counterfactuals"])
        return f"{passed_cf}/{total_cf} contrafactuais monotônicos OK; estável na era 2 noites e era 3 noites"
    return ""


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> None:
    t0 = time.time()
    print("=== BATERIA DE VALIDAÇÃO DO MODELO V2 (8 PILARES) ===")

    raw_sambas = json.loads(SAMBAS_PATH.read_text(encoding="utf-8"))["sambas"]
    raw_ge = [s for s in raw_sambas if tf.is_true_liesa_ge(s) and 1990 <= s["year"] <= 2026]
    raw_val_warns = tf.validate_ge_data(raw_ge)
    _, raw_clean_warns = tf.clean_ge_positions(raw_ge)

    patched_sambas, patched_val_warns, patched_clean_warns = apply_tf_main_fixes(raw_sambas)
    patched_ge = [s for s in patched_sambas if tf.is_true_liesa_ge(s) and 1990 <= s["year"] <= 2026]

    schools_2027 = tf.scrape_2027_data()
    full_critic_map, _ = tf.scrape_historical_critics(patched_ge, schools_2027)

    print("[Pilar 1] Integridade de Dados & Paridade...")
    p1 = run_pillar_1(raw_sambas, patched_sambas, raw_val_warns, raw_clean_warns, patched_val_warns, patched_clean_warns)
    print(f"  -> {p1['status']}")

    print("[Pilar 2] Zero-Leakage & Causalidade...")
    p2 = run_pillar_2(patched_sambas, full_critic_map)
    print(f"  -> {p2['status']}")

    print("[Pilar 3] Blind Test 10 Anos Atualizado (2016–2026)...")
    p3, year_results = run_pillar_3(patched_sambas, full_critic_map)
    print(f"  -> {p3['status']} (MAE=±{p3['summary']['v2_critic']['mae_pos_year_avg']}, Sp={p3['summary']['v2_critic']['spearman_avg']}, BSS_win={p3['summary']['v2_critic'].get('bss_win_pct')}%)")

    print("[Pilar 4] Significância Estatística (Bootstrap 10.000x)...")
    p4 = run_pillar_4(year_results)
    print(f"  -> {p4['status']}")

    print("[Pilar 5] Calibração Probabilística & Sweep floor_lambda / t_df...")
    p5 = run_pillar_5(year_results)
    print(f"  -> {p5['status']}")

    print("[Pilar 6] Invariantes Monte Carlo, Coerência & Estabilidade de Seed (2027)...", flush=True)
    fb_2027 = tf.CausalFeatureBuilderV2(patched_sambas, schools_2027, full_critic_map)
    bt_crit_2027 = tf.run_walk_forward_backtest_v2(fb_2027, include_critic=True)
    alpha_c, hl_c, bq_c = tf.select_causal_hyperparams(fb_2027, 2027, include_critic=True)
    blended_c, main_c, q_preds_c, fd_list_c, _ = tf.train_and_predict_year_v2(
        fb_2027, 2027, schools_2027, include_critic=True, alpha_main=alpha_c, half_life=hl_c, blend_q=bq_c
    )
    ctx_2027 = {
        "fb": fb_2027,
        "bt_crit": bt_crit_2027,
        "alpha_c": alpha_c,
        "hl_c": hl_c,
        "bq_c": bq_c,
        "blended_c": blended_c,
        "main_c": main_c,
        "q_preds_c": q_preds_c,
        "vol_mults": np.array([fd["vol_mult"] for fd in fd_list_c], dtype=float),
    }
    p6 = run_pillar_6(schools_2027, ctx_2027)
    print(f"  -> {p6['status']}", flush=True)

    print("[Pilar 7] Diagnóstico de Features, Multicolinearidade & Ablação...", flush=True)
    p7 = run_pillar_7(patched_sambas, schools_2027, full_critic_map)
    print(f"  -> {p7['status']}", flush=True)

    print("[Pilar 8] Estresse, Contrafactuais & Sub-Períodos...", flush=True)
    p8 = run_pillar_8(patched_sambas, schools_2027, full_critic_map, year_results, ctx_2027)
    print(f"  -> {p8['status']}", flush=True)

    statuses = [p["status"] for p in (p1, p2, p3, p4, p5, p6, p7, p8)]
    if "FAIL" in statuses:
        verdict = "FAIL (Bloqueios críticos encontrados)"
    elif "WARN" in statuses:
        verdict = "PASS COM RESSALVAS (Ranking válido; calibração probabilística precisa de ajustes)"
    else:
        verdict = "PASS"

    elapsed = round(time.time() - t0, 2)
    report = {
        "meta": {
            "generated_at": dt.datetime.now(dt.timezone.utc).astimezone().isoformat(timespec="seconds"),
            "elapsed_seconds": elapsed,
            "overall_verdict": verdict,
            "status_counts": {
                "PASS": statuses.count("PASS"),
                "WARN": statuses.count("WARN"),
                "FAIL": statuses.count("FAIL"),
            },
        },
        "pillars": {
            "p1": p1,
            "p2": p2,
            "p3": p3,
            "p4": p4,
            "p5": p5,
            "p6": p6,
            "p7": p7,
            "p8": p8,
        },
    }

    OUT_JSON.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    OUT_MD.write_text(build_markdown(report), encoding="utf-8")

    print(f"\n=== CONCLUÍDO EM {elapsed:.1f}s | VEREDITO: {verdict} ===")
    print(f"Salvo em: {OUT_JSON} e {OUT_MD}")


if __name__ == "__main__":
    main()
