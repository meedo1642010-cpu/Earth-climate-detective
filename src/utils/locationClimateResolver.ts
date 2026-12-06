/**
 * Resolves consistent climate telemetry and real-time anomaly metrics
 * for any 3D Globe selection (Country, NASA Hotspot, or Custom Earth Point)
 * at a given Year (2000-2040) and Month (1-12).
 *
 * Used to synchronize the 3D Earth Globe, Sidebar Inspector, and Visual Farm / Polar Simulator.
 */

import { ActiveInspectorItem, ClimateRegion, DataBranch } from '../types/climate';
import { AppLanguage } from '../types/units';
import {
  calculateMonthlyTemperature,
  getCountryHumidity,
  getCountryWind,
  getGlobalMeanAnomaly,
  getLocalizedMonthName,
} from '../data/countriesData';
import {
  localizeInspectorItemLandmark,
  localizeInspectorItemName,
  localizeSeason,
} from '../i18n/climateDataAr';
import { getCoupledNasaEffectsForLocation } from '../data/nasaInstrumentVariables';
import type { FarmCropId } from '../components/VisualFarmSimulatorModal';

export interface GlobeLocationClimateSnapshot {
  isGlobeConnected: boolean;
  placeId: string;
  placeName: string;
  placeType: 'country' | 'hotspot' | 'custom' | 'global';
  flagEmoji: string;
  landmarkName: string;
  landmarkIcon: string;
  lat: number;
  lng: number;
  year: number;
  month: number;
  monthName: string;
  seasonName: string;
  isAiPrediction: boolean;

  // Core atmospheric conditions fed into Visual Simulator
  temperatureC: number;
  baselineTempC: number;
  tempAnomalyC: number;
  humidityPct: number;
  baselineHumidityPct: number;
  humidityAnomalyPct: number;
  windSpeedMs: number;
  vpdKPa: number;
  dewPointC: number;

  // Derived soil moisture evaporation & frost stress real-time anomaly metrics
  soilMoistureM3M3: number;
  soilMoistureBaselineM3M3: number;
  soilMoistureAnomalyPct: number;
  evaporationRateMmDay: number;
  evaporationBaselineMmDay: number;
  evaporationAnomalyPct: number;
  frostStressIndex: number; // 0.0 to 1.0
  frostAnomalyNote: string;

  // Suggested simulator defaults for this place
  recommendedEnvironment: 'farm' | 'polar';
  recommendedCrop: FarmCropId;
}

export function resolveLocationClimateSnapshot(
  item: ActiveInspectorItem | null | undefined,
  year: number = 2026,
  month: number = 11,
  activeBranch: DataBranch = 'temperature',
  lang: AppLanguage = 'en'
): GlobeLocationClimateSnapshot {
  const isAr = lang === 'ar';
  const safeYear = Math.max(2000, Math.min(2040, Math.round(year)));
  const safeMonth = Math.max(1, Math.min(12, Math.round(month)));
  const monthName = getLocalizedMonthName(safeMonth, lang);
  const isAiPrediction = safeYear > 2026 || (safeYear === 2026 && safeMonth > 11);
  const globalAnomaly = getGlobalMeanAnomaly(safeYear);

  // If no location is clicked on the 3D globe yet, derive a temperate agricultural planetary baseline
  if (!item) {
    const baseTemp = 20.6;
    const tempAnomalyC = Number(globalAnomaly.toFixed(2));
    const temperatureC = Number((baseTemp + (tempAnomalyC - 0.65)).toFixed(1));
    const baselineHumidityPct = 66;
    const humidityAnomalyPct = Number((-(tempAnomalyC - 0.65) * 1.6).toFixed(1));
    const humidityPct = Number(Math.max(15, Math.min(95, baselineHumidityPct + humidityAnomalyPct)).toFixed(1));
    const windSpeedMs = 3.8;

    const es = 0.61078 * Math.exp((17.27 * temperatureC) / (temperatureC + 237.3));
    const ea = es * (humidityPct / 100);
    const vpdKPa = Number(Math.max(0.05, es - ea).toFixed(2));
    const logE = Math.log(Math.max(0.01, ea / 0.61078));
    const dewPointC = Number(((237.3 * logE) / (17.27 - logE)).toFixed(1));

    const evaporationBaselineMmDay = 2.6;
    const evaporationRateMmDay = Number(
      Math.max(0.2, evaporationBaselineMmDay * (1 + vpdKPa * 0.35 + tempAnomalyC * 0.14)).toFixed(2)
    );
    const evaporationAnomalyPct = Number(
      (((evaporationRateMmDay - evaporationBaselineMmDay) / evaporationBaselineMmDay) * 100).toFixed(1)
    );
    const soilMoistureBaselineM3M3 = 0.25;
    const soilMoistureM3M3 = Number(
      Math.max(0.05, Math.min(0.45, soilMoistureBaselineM3M3 - (tempAnomalyC - 0.65) * 0.014)).toFixed(3)
    );
    const soilMoistureAnomalyPct = Number(
      (((soilMoistureM3M3 - soilMoistureBaselineM3M3) / soilMoistureBaselineM3M3) * 100).toFixed(1)
    );

    const rawSeason =
      safeMonth >= 6 && safeMonth <= 8
        ? 'Boreal Summer'
        : safeMonth >= 3 && safeMonth <= 5
        ? 'Boreal Spring'
        : safeMonth >= 9 && safeMonth <= 11
        ? 'Boreal Autumn'
        : 'Boreal Winter';

    return {
      isGlobeConnected: false,
      placeId: 'global-temperate-baseline',
      placeName: isAr ? 'المرجع الزراعي العالمي' : 'Global Agricultural Reference',
      placeType: 'global',
      flagEmoji: '🌍',
      landmarkName: isAr ? 'الأراضي الزراعية في خطوط العرض الوسطى' : 'Planetary Mid-Latitude Cropland',
      landmarkIcon: '🌾',
      lat: 41.5,
      lng: -93.5,
      year: safeYear,
      month: safeMonth,
      monthName,
      seasonName: localizeSeason(rawSeason, lang),
      isAiPrediction,
      temperatureC,
      baselineTempC: baseTemp,
      tempAnomalyC,
      humidityPct,
      baselineHumidityPct,
      humidityAnomalyPct,
      windSpeedMs,
      vpdKPa,
      dewPointC,
      soilMoistureM3M3,
      soilMoistureBaselineM3M3,
      soilMoistureAnomalyPct,
      evaporationRateMmDay,
      evaporationBaselineMmDay,
      evaporationAnomalyPct,
      frostStressIndex: 0,
      frostAnomalyNote: isAr
        ? 'فوق درجة التجمد؛ لا يوجد إجهاد صقيع نشط حالياً'
        : 'Above freezing; no active cryo-frost stress',
      recommendedEnvironment: 'farm',
      recommendedCrop: 'Wheat',
    };
  }

  const isCountry = 'type' in item && item.type === 'country';
  const isCustom = 'type' in item && item.type === 'custom';
  const placeType: 'country' | 'hotspot' | 'custom' = isCountry ? 'country' : isCustom ? 'custom' : 'hotspot';
  const hotspot = placeType === 'hotspot' ? (item as unknown as ClimateRegion) : null;

  // 1. Resolve Baseline & Monthly Temperature (matching SidebarDataPanel)
  let baseAnnualTempC = 20.0;
  let rateDecadeC = 0.3;
  let warmingMultiplier = 1.3;

  if (isCountry) {
    baseAnnualTempC = item.baselineTempC;
    rateDecadeC = item.warmingRateDecadeC;
    warmingMultiplier = item.warmingMultiplier;
  } else if (isCustom) {
    const latAbs = Math.abs(item.lat);
    baseAnnualTempC = Number((28 - 45 * Math.pow(Math.sin((latAbs * Math.PI) / 180), 1.8)).toFixed(1));
    warmingMultiplier = 1.0 + 1.4 * (latAbs / 90);
    rateDecadeC = Number((0.26 * warmingMultiplier).toFixed(2));
  } else if (hotspot) {
    const latAbs = Math.abs(hotspot.lat);
    warmingMultiplier = 1.0 + 1.3 * (latAbs / 90);
    if (hotspot.id === 'arctic-sea-ice') { baseAnnualTempC = -16.5; warmingMultiplier = 2.8; }
    else if (hotspot.id === 'greenland-ice-sheet') { baseAnnualTempC = -18.2; warmingMultiplier = 2.9; }
    else if (hotspot.id === 'antarctic-pine-island') { baseAnnualTempC = -24.8; warmingMultiplier = 2.3; }
    else if (hotspot.id === 'tibetan-plateau') { baseAnnualTempC = 1.5; warmingMultiplier = 1.9; }
    else if (hotspot.id === 'sahara-sahel') { baseAnnualTempC = 28.5; warmingMultiplier = 1.6; }
    else if (hotspot.id === 'amazon-basin') { baseAnnualTempC = 26.2; warmingMultiplier = 1.35; }
    else if (hotspot.id === 'great-barrier-reef') { baseAnnualTempC = 26.8; warmingMultiplier = 1.3; }
    else if (hotspot.id === 'north-atlantic-sst') { baseAnnualTempC = 12.4; warmingMultiplier = 1.4; }
    else if (hotspot.id === 'california-sierra') { baseAnnualTempC = 14.8; warmingMultiplier = 1.5; }
    else if (hotspot.id === 'lake-chad-basin') { baseAnnualTempC = 28.0; warmingMultiplier = 1.4; }
    else {
      baseAnnualTempC = Number((27 - 44 * Math.pow(Math.sin((latAbs * Math.PI) / 180), 1.8)).toFixed(1));
    }
    rateDecadeC = Number((0.28 * warmingMultiplier).toFixed(2));
  }

  const monthTemp = calculateMonthlyTemperature(
    {
      lat: item.lat,
      baselineTempC: baseAnnualTempC,
      warmingRateDecadeC: rateDecadeC,
      warmingMultiplier,
    },
    safeYear,
    safeMonth,
    lang
  );

  const temperatureC = monthTemp.monthlyTempC;
  const baselineTempC = monthTemp.baselineMonthTempC;
  const tempAnomalyC = monthTemp.monthAnomalyC;

  // 2. Resolve Relative Humidity, Anomaly, VPD & Dew Point
  let humidityPct = 65;
  let baselineHumidityPct = 65;
  let humidityAnomalyPct = 0;
  let vpdKPa = 1.0;
  let dewPointC = 12.0;

  if (isCountry) {
    const hum = getCountryHumidity(item as any, safeYear, safeMonth);
    humidityPct = hum.currentRelativeHumidityPct;
    baselineHumidityPct = hum.baselineRelativeHumidityPct;
    humidityAnomalyPct = hum.relativeHumidityAnomalyPct;
    vpdKPa = hum.vaporPressureDeficitKPa;
    dewPointC = hum.dewPointC;
  } else if (hotspot?.humidityMetrics) {
    const m = hotspot.humidityMetrics;
    const yearOffset = safeYear - 2000;
    const decadalRHGain = -0.22 * (yearOffset / 10);
    baselineHumidityPct = m.relativeHumidityPct || 68;
    humidityAnomalyPct = Number(((m.relativeHumidityAnomalyPct || -2.0) + decadalRHGain).toFixed(1));
    humidityPct = Number(Math.max(10, Math.min(98, baselineHumidityPct + decadalRHGain)).toFixed(1));
    const es = 0.61078 * Math.exp((17.27 * temperatureC) / (temperatureC + 237.3));
    const ea = es * (humidityPct / 100);
    vpdKPa = Number(Math.max(0.05, es - ea).toFixed(2));
    const logE = Math.log(Math.max(0.01, ea / 0.61078));
    dewPointC = Number(((237.3 * logE) / (17.27 - logE)).toFixed(1));
  } else {
    const latAbs = Math.abs(item.lat);
    baselineHumidityPct = latAbs < 15 ? 78 : latAbs <= 35 ? 48 : latAbs > 60 ? 76 : 64;
    humidityAnomalyPct = Number((tempAnomalyC * -1.5).toFixed(1));
    humidityPct = Number(Math.max(12, Math.min(96, baselineHumidityPct + humidityAnomalyPct)).toFixed(1));
    const es = 0.61078 * Math.exp((17.27 * temperatureC) / (temperatureC + 237.3));
    const ea = es * (humidityPct / 100);
    vpdKPa = Number(Math.max(0.05, es - ea).toFixed(2));
    const logE = Math.log(Math.max(0.01, ea / 0.61078));
    dewPointC = Number(((237.3 * logE) / (17.27 - logE)).toFixed(1));
  }

  // 3. Resolve Surface Wind Speed
  let windSpeedMs = 4.5;
  if (isCountry) {
    const w = getCountryWind(item as any, safeYear, safeMonth);
    windSpeedMs = w.meanWindSpeedMs;
  } else if (hotspot?.windMetrics) {
    const m = hotspot.windMetrics;
    const yearOffset = safeYear - 2000;
    const decadalGain = ((m.decadalTrendPct || 4.0) / 100) * (yearOffset / 10) * (m.meanWindSpeedMs || 8.0);
    const isNorthern = item.lat >= 0;
    const isWinter = isNorthern ? (safeMonth === 12 || safeMonth <= 2) : (safeMonth >= 6 && safeMonth <= 8);
    const isSummer = isNorthern ? (safeMonth >= 6 && safeMonth <= 8) : (safeMonth === 12 || safeMonth <= 2);
    const seasonalFactor = isWinter ? 1.15 : isSummer ? 0.92 : 1.03;
    windSpeedMs = Number(Math.max(0.8, ((m.meanWindSpeedMs || 8.0) + decadalGain) * seasonalFactor).toFixed(1));
  } else {
    const latAbs = Math.abs(item.lat);
    windSpeedMs = Number((4.2 + 4.2 * Math.pow(latAbs / 60, 1.4)).toFixed(1));
  }

  // 4. Coupled Soil Moisture & Evaporation Anomalies (GLDAS / MERRA-2 physics)
  const coupledHumidity = getCoupledNasaEffectsForLocation(
    item,
    safeYear,
    safeMonth,
    activeBranch === 'wind' ? 'humidity' : 'humidity',
    temperatureC,
    humidityPct,
    windSpeedMs
  );
  const etEffect = coupledHumidity.find((e) => e.id === 'evapotranspiration');
  const smEffect = coupledHumidity.find((e) => e.id === 'soil-moisture');

  const soilMoistureBaselineM3M3 = smEffect?.baselineValue ?? 0.245;
  const soilMoistureM3M3 = smEffect?.currentValue ?? 0.215;
  const soilMoistureAnomalyPct = Number(
    (((soilMoistureM3M3 - soilMoistureBaselineM3M3) / Math.max(0.05, soilMoistureBaselineM3M3)) * 100).toFixed(1)
  );

  // Physical latent heat / soil moisture evaporation flux modulated by VPD, thermal anomaly & wind
  const etBaseline = etEffect?.baselineValue ?? 2.5;
  const thermalDrive = Math.max(0.15, (temperatureC + 5) / 25);
  const windVentFactor = 1 + Math.min(0.45, windSpeedMs * 0.03);
  const vpdDrive = 0.65 + Math.min(1.4, vpdKPa * 0.42);
  const evaporationRateMmDay =
    temperatureC <= 0
      ? Number(Math.max(0.05, 0.18 * (windSpeedMs / 10 + 0.3)).toFixed(2))
      : Number(Math.max(0.25, etBaseline * thermalDrive * vpdDrive * windVentFactor * 0.72).toFixed(2));
  const evaporationAnomalyPct = Number(
    (((evaporationRateMmDay - etBaseline) / Math.max(0.2, etBaseline)) * 100).toFixed(1)
  );

  // 5. Frost Stress Real-Time Anomaly Index (0.0 to 1.0)
  // Activates below +4°C (late spring frost nucleation + convective wind chill) and maximizes below -8°C
  const windChillDrop = windSpeedMs > 1.5 && temperatureC <= 6
    ? Math.max(0, (temperatureC - (13.12 + 0.6215 * temperatureC - 11.37 * Math.pow(windSpeedMs, 0.16) + 0.3965 * temperatureC * Math.pow(windSpeedMs, 0.16))))
    : 0;
  const effectiveFrostTemp = temperatureC - windChillDrop * 0.45;
  const frostStressIndex =
    effectiveFrostTemp <= 4
      ? Number(Math.max(0, Math.min(1, (4 - effectiveFrostTemp) / 14)).toFixed(2))
      : 0;

  const frostAnomalyNote = isAr
    ? temperatureC <= -6
      ? `تجمد جليدي شديد (${temperatureC}°C) يسبب تجمد التربة العميق وتكوّن بلورات جليدية داخل الخلايا`
      : temperatureC <= 0
      ? `إجهاد صقيع دون الصفر (${temperatureC}°C، انخفاض التبريد بالرياح -${windChillDrop.toFixed(1)}°C) يكوّن الصقيع على الأوراق`
      : frostStressIndex > 0
      ? `مراقبة صقيع حدّية (${temperatureC}°C مع الرياح) تهدد تبرعم الأزهار`
      : `هامش حراري +${temperatureC.toFixed(1)}°C فوق التجمد (شذوذ ${tempAnomalyC >= 0 ? '+' : ''}${tempAnomalyC}°C)`
    : temperatureC <= -6
    ? `Severe cryo-freeze (${temperatureC}°C) driving deep soil frost heave & intracellular ice crystals`
    : temperatureC <= 0
    ? `Sub-zero frost stress (${temperatureC}°C, wind chill drop -${windChillDrop.toFixed(1)}°C) forming hoarfrost on foliage`
    : frostStressIndex > 0
    ? `Borderline frost watch (${temperatureC}°C with wind chill) risking blossom nucleation`
    : `Thermal margin +${temperatureC.toFixed(1)}°C above freezing (Δ ${tempAnomalyC >= 0 ? '+' : ''}${tempAnomalyC}°C anomaly)`;

  // 6. Smart Environment & Crop Suggestion for this Location
  const absLat = Math.abs(item.lat);
  const isPolarPlace =
    item.id === 'arctic-sea-ice' ||
    item.id === 'greenland-ice-sheet' ||
    item.id === 'antarctic-pine-island' ||
    (hotspot?.domain === 'Cryosphere' && temperatureC <= -5);

  const recommendedEnvironment: 'farm' | 'polar' = isPolarPlace ? 'polar' : 'farm';

  let recommendedCrop: FarmCropId = 'Wheat';
  if (absLat >= 30 && absLat <= 46 && humidityPct < 65) {
    recommendedCrop = 'Grapes';
  } else if (temperatureC >= 24 && absLat <= 38) {
    recommendedCrop = 'Corn';
  } else if (absLat >= 36 && absLat <= 54 && temperatureC >= 8 && temperatureC <= 26) {
    recommendedCrop = 'Apple Trees';
  }

  const localizedPlaceName = localizeInspectorItemName(item, lang);
  const fallbackLandmark = isCountry
    ? (isAr ? 'القلب الوطني للدولة' : 'National Heartland')
    : (isAr ? 'موقع رصد تابع لناسا' : 'NASA Observation Site');
  const localizedLandmark = localizeInspectorItemLandmark(item, lang) || fallbackLandmark;

  return {
    isGlobeConnected: true,
    placeId: item.id,
    placeName: localizedPlaceName,
    placeType,
    flagEmoji: (item as { flagEmoji?: string }).flagEmoji || (isCountry ? '🌍' : '🛰️'),
    landmarkName: localizedLandmark,
    landmarkIcon: (item as { landmarkIcon?: string }).landmarkIcon || '📍',
    lat: item.lat,
    lng: item.lng,
    year: safeYear,
    month: safeMonth,
    monthName,
    seasonName: monthTemp.seasonName,
    isAiPrediction,
    temperatureC,
    baselineTempC,
    tempAnomalyC,
    humidityPct,
    baselineHumidityPct,
    humidityAnomalyPct,
    windSpeedMs,
    vpdKPa,
    dewPointC,
    soilMoistureM3M3,
    soilMoistureBaselineM3M3,
    soilMoistureAnomalyPct,
    evaporationRateMmDay,
    evaporationBaselineMmDay: Number(etBaseline.toFixed(2)),
    evaporationAnomalyPct,
    frostStressIndex,
    frostAnomalyNote,
    recommendedEnvironment,
    recommendedCrop,
  };
}
