const kcalNumber = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });

export function formatCalories(calories) {
    return `${kcalNumber.format(calories)} kcal`;
}

export function getFoodCalories(food) {
    let calories = food.calories;
    if (calories == null) {
        const energy = food.에너지_kcal ?? food["에너지(kcal)"];
        if (energy == null || String(energy).trim() === "") return null;

        calories = Number(energy);
        const weight = Number.parseFloat(food.식품중량);
        const referenceWeight = Number.parseFloat(food.영양성분함량기준량);
        if (weight > 0) {
            calories = (calories * weight) / (referenceWeight > 0 ? referenceWeight : 100);
        }
    }

    return Number.isFinite(calories) && calories >= 0 ? calories : null;
}

export function formatFoodWeight(value) {
    const weight = String(value ?? "").trim();
    return /^\d+(\.\d+)?$/.test(weight) ? `${weight} g` : weight;
}
