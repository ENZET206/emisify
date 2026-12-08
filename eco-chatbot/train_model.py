"""Latih model prediksi emisi mobil (g CO2/km) dari data/vehicle.csv.

Jalankan: python train_model.py
Hasil: models/emisi_mobil.joblib

Evaluasi memakai split per model mobil (MAKE+MODEL): model mobil yang ada di data uji tidak
pernah muncul di data latih. Split acak biasa terlalu optimis karena varian model yang sama
(beda tahun/transmisi) bisa tersebar di data latih & uji. Split per model meniru pemakaian
nyata di chatbot: prediksi hanya dipakai untuk mobil yang TIDAK ada di dataset.
"""
import os

import joblib
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.feature_extraction import DictVectorizer
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import make_pipeline

from vehicle_model import MODEL_PATH, baris_ke_fitur, muat_data


def buat_model():
    return make_pipeline(
        DictVectorizer(sparse=False),
        HistGradientBoostingRegressor(max_iter=500, learning_rate=0.08, random_state=42),
    )


def main():
    rows = muat_data()
    X = [baris_ke_fitur(r) for r in rows]
    y = [float(r["EMISSIONS"]) for r in rows]
    groups = [r["MAKE"] + "|" + r["MODEL"] for r in rows]

    idx_tr, idx_te = next(GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42).split(X, y, groups))
    X_tr, y_tr = [X[i] for i in idx_tr], [y[i] for i in idx_tr]
    X_te, y_te = [X[i] for i in idx_te], [y[i] for i in idx_te]

    model = buat_model().fit(X_tr, y_tr)
    pred_tr, pred_te = model.predict(X_tr), model.predict(X_te)
    print(f"Data latih: {len(X_tr)} baris, data uji: {len(X_te)} baris "
          f"({len({groups[i] for i in idx_te})} model mobil yang tidak dilihat saat latihan)")
    print(f"          {'latih':>8} {'uji':>8}")
    print(f"R^2       {r2_score(y_tr, pred_tr):8.3f} {r2_score(y_te, pred_te):8.3f}")
    print(f"MAE g/km  {mean_absolute_error(y_tr, pred_tr):8.1f} {mean_absolute_error(y_te, pred_te):8.1f}")
    print("(Selisih latih vs uji yang kecil = tidak overfitting.)")

    # Latih ulang dengan seluruh data untuk dipakai chatbot.
    model = buat_model().fit(X, y)
    os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
    joblib.dump(model, MODEL_PATH)
    print(f"Model disimpan ke {MODEL_PATH}")


if __name__ == "__main__":
    main()
