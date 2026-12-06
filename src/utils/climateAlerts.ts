/**
 * Earth Climate Detective - Climate Alerts & Scientific Milestone Engine
 * Evaluates threshold-based scientific milestones (IPCC AR6, Paris Agreement, NOAA Coral Reef Watch, WMO)
 * for any selected country, NASA hotspot, or planetary coordinate.
 */

import { ActiveInspectorItem, ClimateRegion } from '../types/climate';
import { AppLanguage } from '../types/units';
import { getGlobalMeanAnomaly, calculateMonthlyTemperature, getLocalizedMonthName } from '../data/countriesData';
import { localizeInspectorItemLandmark, localizeInspectorItemName } from '../i18n/climateDataAr';

export type AlertStatus = 'TRIGGERED' | 'IMMINENT' | 'APPROACHING' | 'SAFE';
export type AlertSeverity = 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';

export interface ClimateAlertMilestone {
  id: string;
  title: string;
  category: 'Thermal Anomaly' | 'Seasonal Extremes' | 'Tipping Point' | 'Ecosystem & Human';
  categoryLabel?: string;
  thresholdValue: number;
  currentValue: number;
  unit: string;
  status: AlertStatus;
  statusLabel?: string;
  crossingYear: number | null; // e.g. 2018 or 2031
  severity: AlertSeverity;
  severityLabel?: string;
  scientificBasis: string;
  observedImpact: string;
  adaptationAction: string;
  progressPercent: number; // 0 to 100+
}

export interface ClimateAlertsReport {
  locationName: string;
  flagEmoji?: string;
  famousLandmark?: string;
  currentYear: number;
  currentMonth: number;
  anomalyC: number;
  currentTempC: number;
  criticalCount: number;
  imminentCount: number;
  approachingCount: number;
  safeCount: number;
  highestSeverity: AlertSeverity;
  primaryWarningHeadline: string;
  alerts: ClimateAlertMilestone[];
}

// What this does: Calculates how many degrees warmer (or cooler) a country, hotspot, or point is in any given year from 2000 to 2040.
// On the website: Feeds the "+X.X°C" warming numbers into the alert cards and progress bars.
// Used as: The yearly temperature-change helper inside climate alert checks.
export function getAnomalyForYear(item: ActiveInspectorItem, y: number): number {
  const globalAnomaly = getGlobalMeanAnomaly(y);
  if ('type' in item && item.type === 'country') {
    const yearOffset = y - 2000;
    const decadalGain = (item.warmingRateDecadeC / 10) * yearOffset;
    return Number((decadalGain + (globalAnomaly - 0.65) * (item.warmingMultiplier - 1.0) * 0.4).toFixed(2));
  }
  if ('type' in item && item.type === 'custom') {
    const latAbs = Math.abs(item.lat);
    const amp = 1.0 + 1.4 * (latAbs / 90);
    return Number((globalAnomaly * amp).toFixed(2));
  }
  const hotspot = item as ClimateRegion;
  const latAbs = Math.abs(hotspot.lat);
  let amp = 1.3;
  if (hotspot.id === 'arctic-sea-ice') amp = 2.8;
  else if (hotspot.id === 'greenland-ice-sheet') amp = 2.9;
  else if (hotspot.id === 'antarctic-pine-island') amp = 2.3;
  else if (hotspot.id === 'tibetan-plateau') amp = 1.9;
  else if (hotspot.id === 'sahara-sahel') amp = 1.6;
  else if (hotspot.id === 'amazon-basin') amp = 1.35;
  else if (hotspot.id === 'great-barrier-reef') amp = 1.3;
  else if (hotspot.id === 'north-atlantic-sst') amp = 1.4;
  else if (hotspot.id === 'california-sierra') amp = 1.5;
  else if (hotspot.id === 'lake-chad-basin') amp = 1.4;
  else amp = 1.0 + 1.3 * (latAbs / 90);

  return Number((globalAnomaly * amp).toFixed(2));
}

// What this does: Loops from year 2000 to 2040 to find the exact first year when warming crosses a danger threshold (like +1.5°C).
// On the website: Shows users "Crosses in 2029" inside the Climate Alerts window so they can see when a danger point hits.
// Used as: The threshold crossing-year finder.
function findAnomalyCrossingYear(item: ActiveInspectorItem, threshold: number): number | null {
  for (let y = 2000; y <= 2040; y++) {
    const a = getAnomalyForYear(item, y);
    if (a >= threshold) {
      return y;
    }
  }
  return null;
}

// What this does: Checks all major climate danger rules (Paris +1.5°C limit, summer heatwaves, coral/ice thresholds) for the selected place and builds a full warning report.
// On the website: Powers the "Climate Threshold Alerts" popup window and warning counters in the side panel.
// Used as: The main alert evaluation engine for any country or hotspot.
export function evaluateClimateAlerts(
  item: ActiveInspectorItem,
  currentYear: number,
  currentMonth: number = 7,
  lang: AppLanguage = 'en'
): ClimateAlertsReport {
  const isAr = lang === 'ar';
  const currentAnomaly = getAnomalyForYear(item, currentYear);

  // Extract baseline and rates
  let baselineTemp = 20.0;
  let rateDecade = 0.35;
  let warmingMultiplier = 1.3;

  if ('type' in item && item.type === 'country') {
    baselineTemp = item.baselineTempC;
    rateDecade = item.warmingRateDecadeC;
    warmingMultiplier = item.warmingMultiplier;
  } else if ('type' in item && item.type === 'custom') {
    const latAbs = Math.abs(item.lat);
    baselineTemp = Number((28 - 45 * Math.pow(Math.sin((latAbs * Math.PI) / 180), 1.8)).toFixed(1));
    rateDecade = Number((0.26 * (1.0 + 1.4 * (latAbs / 90))).toFixed(2));
    warmingMultiplier = 1.0 + 1.2 * (latAbs / 90);
  } else {
    const h = item as ClimateRegion;
    if (h.id === 'arctic-sea-ice') { baselineTemp = -16.5; rateDecade = 0.78; warmingMultiplier = 2.8; }
    else if (h.id === 'greenland-ice-sheet') { baselineTemp = -18.2; rateDecade = 0.81; warmingMultiplier = 2.9; }
    else if (h.id === 'antarctic-pine-island') { baselineTemp = -24.8; rateDecade = 0.64; warmingMultiplier = 2.3; }
    else if (h.id === 'tibetan-plateau') { baselineTemp = 1.5; rateDecade = 0.53; warmingMultiplier = 1.9; }
    else if (h.id === 'sahara-sahel') { baselineTemp = 28.5; rateDecade = 0.45; warmingMultiplier = 1.6; }
    else if (h.id === 'amazon-basin') { baselineTemp = 26.2; rateDecade = 0.38; warmingMultiplier = 1.35; }
    else if (h.id === 'great-barrier-reef') { baselineTemp = 26.8; rateDecade = 0.36; warmingMultiplier = 1.3; }
    else if (h.id === 'north-atlantic-sst') { baselineTemp = 12.4; rateDecade = 0.39; warmingMultiplier = 1.4; }
    else if (h.id === 'california-sierra') { baselineTemp = 14.8; rateDecade = 0.42; warmingMultiplier = 1.5; }
    else if (h.id === 'lake-chad-basin') { baselineTemp = 28.0; rateDecade = 0.39; warmingMultiplier = 1.4; }
    else {
      const latAbs = Math.abs(h.lat);
      baselineTemp = Number((27 - 44 * Math.pow(Math.sin((latAbs * Math.PI) / 180), 1.8)).toFixed(1));
      rateDecade = Number((0.28 * (1.0 + 1.3 * (latAbs / 90))).toFixed(2));
    }
  }

  const currentTempC = Number((baselineTemp + currentAnomaly).toFixed(1));

  // Monthly temperature climatology
  const locProfile = { lat: item.lat, baselineTempC: baselineTemp, warmingRateDecadeC: rateDecade, warmingMultiplier };
  calculateMonthlyTemperature(locProfile, currentYear, currentMonth, lang);

  // Peak summer month temperature
  const isNorthern = item.lat >= 0;
  const peakWarmMonth = isNorthern ? 7 : 1;
  const peakWarmData = calculateMonthlyTemperature(locProfile, currentYear, peakWarmMonth, lang);
  const peakWarmMonthName = getLocalizedMonthName(peakWarmMonth, lang);

  const alerts: ClimateAlertMilestone[] = [];

  // Helper to determine status and progress
  const getStatus = (current: number, threshold: number, crossingYr: number | null): AlertStatus => {
    if (current >= threshold || (crossingYr !== null && crossingYr <= currentYear)) {
      return 'TRIGGERED';
    }
    if (crossingYr !== null && crossingYr <= currentYear + 5) {
      return 'IMMINENT';
    }
    if (crossingYr !== null && crossingYr <= 2040) {
      return 'APPROACHING';
    }
    return 'SAFE';
  };

  const mapCategoryLabel = (cat: ClimateAlertMilestone['category']): string => {
    if (!isAr) return cat;
    const map: Record<ClimateAlertMilestone['category'], string> = {
      'Thermal Anomaly': 'الشذوذ الحراري',
      'Seasonal Extremes': 'التطرف الموسمي',
      'Tipping Point': 'نقطة التحول الحرجة',
      'Ecosystem & Human': 'النظام البيئي والإنسان',
    };
    return map[cat] || cat;
  };

  const mapStatusLabel = (st: AlertStatus): string => {
    if (!isAr) return st;
    const map: Record<AlertStatus, string> = {
      TRIGGERED: 'مُفعَّل (متجاوز)',
      IMMINENT: 'وشيك الحدوث',
      APPROACHING: 'قيد الاقتراب',
      SAFE: 'ضمن الحد الآمن',
    };
    return map[st];
  };

  const mapSeverityLabel = (sev: AlertSeverity): string => {
    if (!isAr) return sev;
    const map: Record<AlertSeverity, string> = {
      CRITICAL: 'حرج',
      HIGH: 'مرتفع',
      MODERATE: 'متوسط',
      LOW: 'منخفض',
    };
    return map[sev];
  };

  const localizedName = localizeInspectorItemName(item, lang);
  const localizedLandmark = localizeInspectorItemLandmark(item, lang);

  // 1. Threshold 1: +1.5°C Paris Agreement Limit
  const t1Limit = 1.5;
  const t1Year = findAnomalyCrossingYear(item, t1Limit);
  const t1Status = getStatus(currentAnomaly, t1Limit, t1Year);
  const t1Sev: AlertSeverity = t1Status === 'TRIGGERED' ? 'CRITICAL' : t1Status === 'IMMINENT' ? 'HIGH' : 'MODERATE';
  alerts.push({
    id: 'paris-1-5c',
    title: isAr ? 'حاجز أمان اتفاق باريس +1.5°C' : '+1.5°C Paris Agreement Guardrail',
    category: 'Thermal Anomaly',
    categoryLabel: mapCategoryLabel('Thermal Anomaly'),
    thresholdValue: t1Limit,
    currentValue: currentAnomaly,
    unit: '°C',
    status: t1Status,
    statusLabel: mapStatusLabel(t1Status),
    crossingYear: t1Year,
    severity: t1Sev,
    severityLabel: mapSeverityLabel(t1Sev),
    scientificBasis: isAr
      ? 'المادة 2 من اتفاق باريس (UNFCCC) والتقرير الخاص للهيئة الحكومية حول 1.5°C (SR15).'
      : 'UNFCCC Paris Agreement Article 2 & IPCC Special Report on 1.5°C (SR15).',
    observedImpact: isAr
      ? 'يرفع تجاوز هذا الحاجز بحدة تقلبات الأمطار المتطرفة والإجهاد الحراري الزراعي ويدفع الموائل البحرية نحو القطبين.'
      : 'Exceeding this boundary sharply increases extreme rainfall volatility, agricultural heat stress, and shifts marine habitats poleward.',
    adaptationAction: isAr
      ? 'نشر شبكات الطاقة المتجددة الصغيرة، وتوسيع الممرات الخضراء المظللة بالمدن، وفرض معايير العزل الحراري للمباني.'
      : 'Deploy renewable micro-grids, expand municipal shaded green corridors, and enforce building insulation thermal codes.',
    progressPercent: Math.min(150, Math.round((currentAnomaly / t1Limit) * 100)),
  });

  // 2. Threshold 2: +2.0°C High-Risk Tipping Threshold
  const t2Limit = 2.0;
  const t2Year = findAnomalyCrossingYear(item, t2Limit);
  const t2Status = getStatus(currentAnomaly, t2Limit, t2Year);
  const t2Sev: AlertSeverity = t2Status === 'TRIGGERED' ? 'CRITICAL' : t2Status === 'IMMINENT' ? 'HIGH' : 'MODERATE';
  alerts.push({
    id: 'paris-2-0c',
    title: isAr ? 'حد زعزعة الاستقرار الشديد +2.0°C' : '+2.0°C Severe Destabilization Limit',
    category: 'Thermal Anomaly',
    categoryLabel: mapCategoryLabel('Thermal Anomaly'),
    thresholdValue: t2Limit,
    currentValue: currentAnomaly,
    unit: '°C',
    status: t2Status,
    statusLabel: mapStatusLabel(t2Status),
    crossingYear: t2Year,
    severity: t2Sev,
    severityLabel: mapSeverityLabel(t2Sev),
    scientificBasis: isAr
      ? 'تقرير التقييم السادس للهيئة الحكومية IPCC WGII (AR6) الفصل 16 للمخاطر الرئيسية.'
      : 'IPCC WGII Sixth Assessment Report (AR6) Chapter 16 Key Risks & Burning Embers.',
    observedImpact: isAr
      ? 'تضاعف وتيرة الجفاف الحاد، وعجز حاد في المياه السطحية صيفاً، وتسارع فقدان الأنواع المستوطنة.'
      : 'Doubling of extreme drought frequency, acute surface water deficits in summer months, and accelerated loss of endemic species.',
    adaptationAction: isAr
      ? 'تطبيق إلزامي للري بالتنقيط، وإعادة تدوير المياه المعالجة، وتفعيل أنظمة الاستجابة المبكرة لطوارئ الحرارة.'
      : 'Implement drip irrigation mandates, wastewater recycling, and early heat-health emergency response systems.',
    progressPercent: Math.min(150, Math.round((currentAnomaly / t2Limit) * 100)),
  });

  // 3. Threshold 3: +2.5°C Regional Extreme Heating
  const t3Limit = 2.5;
  const t3Year = findAnomalyCrossingYear(item, t3Limit);
  const t3Status = getStatus(currentAnomaly, t3Limit, t3Year);
  const t3Sev: AlertSeverity = t3Status === 'TRIGGERED' ? 'CRITICAL' : t3Status === 'IMMINENT' ? 'HIGH' : 'MODERATE';
  alerts.push({
    id: 'extreme-2-5c',
    title: isAr ? 'فرط الاحترار الإقليمي +2.5°C' : '+2.5°C Regional Hyper-Warming',
    category: 'Thermal Anomaly',
    categoryLabel: mapCategoryLabel('Thermal Anomaly'),
    thresholdValue: t3Limit,
    currentValue: currentAnomaly,
    unit: '°C',
    status: t3Status,
    statusLabel: mapStatusLabel(t3Status),
    crossingYear: t3Year,
    severity: t3Sev,
    severityLabel: mapSeverityLabel(t3Sev),
    scientificBasis: isAr
      ? 'بيانات ناسا GISTEMP v4 ومؤشرات حالة المناخ العالمي للمنظمة العالمية للأرصاد الجوية (WMO).'
      : 'NASA GISTEMP v4 & WMO State of the Global Climate Indicators.',
    observedImpact: isAr
      ? 'قباب حرارية جوية مستمرة، وجفاف واسع لوقود حرائق الغابات، وتدهور حاد في احتياطيات رطوبة التربة السطحية.'
      : 'Persistent atmospheric heat domes, extensive wildfire fuel drying, and severe degradation of topsoil moisture reserves.',
    adaptationAction: isAr
      ? 'إنشاء خزانات مائية إقليمية، واستخدام طلاءات عاكسة للحرارة في الطرق، وتأمين احتياطي محاصيل مقاومة للمناخ.'
      : 'Construct regional water retention reservoirs, install cool-pavement reflective coatings, and establish climate-resilient crop reserves.',
    progressPercent: Math.min(150, Math.round((currentAnomaly / t3Limit) * 100)),
  });

  // 4. Threshold 4: +3.0°C Planetary Biome Transformation
  const t4Limit = 3.0;
  const t4Year = findAnomalyCrossingYear(item, t4Limit);
  const t4Status = getStatus(currentAnomaly, t4Limit, t4Year);
  const t4Sev: AlertSeverity = t4Status === 'TRIGGERED' ? 'CRITICAL' : t4Status === 'IMMINENT' ? 'HIGH' : 'LOW';
  alerts.push({
    id: 'catastrophic-3-0c',
    title: isAr ? 'حد تحول النظم الحيوية وانهيار التربة الصقيعية +3.0°C' : '+3.0°C Biome & Permafrost Collapse Boundary',
    category: 'Thermal Anomaly',
    categoryLabel: mapCategoryLabel('Thermal Anomaly'),
    thresholdValue: t4Limit,
    currentValue: currentAnomaly,
    unit: '°C',
    status: t4Status,
    statusLabel: mapStatusLabel(t4Status),
    crossingYear: t4Year,
    severity: t4Sev,
    severityLabel: mapSeverityLabel(t4Sev),
    scientificBasis: isAr
      ? 'الفصل 4 من تقرير IPCC AR6 WGI وتقرير نقاط التحول العالمية (لينتون وآخرون).'
      : 'IPCC AR6 WGI Chapter 4 & Global Tipping Points Report (Lenton et al.).',
    observedImpact: isAr
      ? 'إعادة هيكلة بيئية غير خطية، واحتمال تحول الغابات الكثيفة إلى سافانا جافة، وانبعاث لا رجعة فيه لكربون التربة الصقيعية.'
      : 'Non-linear ecological restructuring, potential transition of closed forests to dry savanna, and irreversible permafrost carbon release.',
    adaptationAction: isAr
      ? 'التخطيط الاستراتيجي للانسحاب الآمن من المناطق عالية الخطر، وأحزمة إعادة التشجير، والخفض الجذري للانبعاثات.'
      : 'National strategic retreat planning in high-risk zones, reforestation buffer belts, and radical emissions abatement.',
    progressPercent: Math.min(150, Math.round((currentAnomaly / t4Limit) * 100)),
  });

  // 5. Threshold 5: Peak Summer Human Heat Stress (38°C / 40°C or +4°C summer swing)
  const heatStressThreshold = baselineTemp > 24 ? 40.0 : baselineTemp > 16 ? 36.0 : 28.0;
  const peakSummerTemp = peakWarmData.monthlyTempC;
  const heatStressTriggered = peakSummerTemp >= heatStressThreshold;
  const heatStressImminent = peakSummerTemp >= heatStressThreshold - 1.2;
  const heatStatus: AlertStatus = heatStressTriggered ? 'TRIGGERED' : heatStressImminent ? 'IMMINENT' : 'SAFE';
  const heatSev: AlertSeverity = heatStressTriggered ? 'CRITICAL' : heatStressImminent ? 'HIGH' : 'MODERATE';
  alerts.push({
    id: 'heat-stress-extreme',
    title: isAr
      ? `إجهاد فسيولوجي صيفي حاد (حد أقصى ${heatStressThreshold}°C)`
      : `Extreme Summer Physiological Stress (${heatStressThreshold}°C Max)`,
    category: 'Seasonal Extremes',
    categoryLabel: mapCategoryLabel('Seasonal Extremes'),
    thresholdValue: heatStressThreshold,
    currentValue: peakSummerTemp,
    unit: '°C',
    status: heatStatus,
    statusLabel: mapStatusLabel(heatStatus),
    crossingYear: heatStressTriggered ? currentYear : null,
    severity: heatSev,
    severityLabel: mapSeverityLabel(heatSev),
    scientificBasis: isAr
      ? 'خطط عمل الصحة والحرارة (WHO/WMO) وحدود درجة حرارة الكرة الرطبة (WBGT).'
      : 'WHO/WMO Heat-Health Action Plans & Wet-Bulb Globe Temperature (WBGT) Limits.',
    observedImpact: isAr
      ? `وصول متوسط حرارة ذروة شهر ${peakWarmMonthName} إلى ${peakSummerTemp}°C يهدد سلامة العمل الميداني ويرفع أحمال تبريد شبكة الكهرباء.`
      : `Peak ${peakWarmMonthName} average temperatures reaching ${peakSummerTemp}°C threaten outdoor labor safety and escalate peak electrical grid cooling loads.`,
    adaptationAction: isAr
      ? 'تشريع فترات توقف إلزامية عن العمل خلال ساعات الذروة الحرارية وفتح مراكز تبريد عامة مكيفة.'
      : 'Legislate mandatory work pauses during peak daytime thermal hours, establish public air-conditioned cooling centers.',
    progressPercent: Math.min(140, Math.round((peakSummerTemp / heatStressThreshold) * 100)),
  });

  // 6. Threshold 6: Decadal Acceleration Alert (>0.35°C / decade)
  const rateLimit = 0.35;
  const rateTriggered = rateDecade >= rateLimit;
  const rateStatus: AlertStatus = rateTriggered ? 'TRIGGERED' : 'SAFE';
  const rateSev: AlertSeverity = rateDecade >= 0.5 ? 'CRITICAL' : rateTriggered ? 'HIGH' : 'LOW';
  alerts.push({
    id: 'decadal-acceleration',
    title: isAr ? 'وتيرة احترار عقدية متسارعة (>0.35°C/عقد)' : 'Amplified Decadal Warming Pace (>0.35°C/dec)',
    category: 'Tipping Point',
    categoryLabel: mapCategoryLabel('Tipping Point'),
    thresholdValue: rateLimit,
    currentValue: rateDecade,
    unit: isAr ? '°C/عقد' : '°C/decade',
    status: rateStatus,
    statusLabel: mapStatusLabel(rateStatus),
    crossingYear: 2000,
    severity: rateSev,
    severityLabel: mapSeverityLabel(rateSev),
    scientificBasis: isAr
      ? 'مقدّر ميل سين اللا معلمي (Sen’s Slope) والمراكز الوطنية للمعلومات البيئية (NOAA).'
      : 'Sen’s Slope Non-Parametric Estimator & NOAA National Centers for Environmental Information.',
    observedImpact: isAr
      ? `يتجاوز الاحترار بمعدل ${rateDecade}°C لكل عقد سرعة الخلفية الكوكبية، ما يقلص نافذة التكيف التطوري للنباتات والحيوانات المحلية.`
      : `Warming at ${rateDecade}°C per decade exceeds planetary background velocity, shrinking the evolutionary adaptation window for local flora and fauna.`,
    adaptationAction: isAr
      ? 'تسريع إنشاء ممرات صون التنوع الحيوي وتنفيذ برامج الهجرة المُساعَدة للأنواع الحساسة.'
      : 'Accelerate biodiversity conservation corridors and implement assisted species migration programs.',
    progressPercent: Math.min(180, Math.round((rateDecade / rateLimit) * 100)),
  });

  // 7. Domain / Location Specific Critical Milestone
  let domainAlert: ClimateAlertMilestone | null = null;
  const isHotspot = !('type' in item) || item.type === 'hotspot';
  const hotspotId = isHotspot ? (item as ClimateRegion).id : '';

  if (hotspotId === 'arctic-sea-ice') {
    const st: AlertStatus = currentYear >= 2035 ? 'TRIGGERED' : currentYear >= 2030 ? 'IMMINENT' : 'APPROACHING';
    domainAlert = {
      id: 'blue-ocean-event',
      title: isAr ? 'حدث المحيط الأزرق القطبي (<1.0 مليون كم² جليد بحري)' : 'Arctic Blue Ocean Event (<1.0M km² Sea Ice)',
      category: 'Tipping Point',
      categoryLabel: mapCategoryLabel('Tipping Point'),
      thresholdValue: 1.0,
      currentValue: currentYear >= 2035 ? 0.9 : 3.8,
      unit: isAr ? 'مليون كم²' : 'M km²',
      status: st,
      statusLabel: mapStatusLabel(st),
      crossingYear: 2034,
      severity: 'CRITICAL',
      severityLabel: mapSeverityLabel('CRITICAL'),
      scientificBasis: isAr
        ? 'توقعات مدى الجليد البحري لنماذج CMIP6 وعلوم الغلاف الجليدي في ناسا.'
        : 'CMIP6 Multi-Model Sea Ice Extent Projections & NASA Cryospheric Sciences.',
      observedImpact: isAr
        ? 'فقدان شبه كامل للجليد القطبي متعدد السنوات في سبتمبر، ما يخفض انعكاسية القطب من 0.85 (عاكس) إلى 0.07 (محيط ماص للحرارة).'
        : 'Near total loss of multi-year polar pack ice during September minimum, shifting Arctic albedo from 0.85 (reflective) to 0.07 (absorbing ocean).',
      adaptationAction: isAr
        ? 'تنظيم دولي صارم لممرات الشحن القطبية الناشئة وحظر انبعاثات الكربون الأسود في المناطق القطبية.'
        : 'International maritime regulation of emerging Arctic shipping lanes and strict polar black carbon emission bans.',
      progressPercent: Math.min(100, Math.round(((currentYear - 2000) / 34) * 100)),
    };
  } else if (hotspotId === 'amazon-basin') {
    const st: AlertStatus = currentYear >= 2031 ? 'TRIGGERED' : currentYear >= 2027 ? 'IMMINENT' : 'APPROACHING';
    domainAlert = {
      id: 'amazon-dieback-point',
      title: isAr ? 'نقطة التحول المائية-البيئية لحوض الأمازون (>20% إزالة واحترار)' : 'Amazon Basin Hydro-Ecological Tipping Point (>20% Deforestation + Warming)',
      category: 'Tipping Point',
      categoryLabel: mapCategoryLabel('Tipping Point'),
      thresholdValue: 20.0,
      currentValue: currentYear >= 2031 ? 21.4 : 17.8,
      unit: isAr ? '% عجز الظلة' : '% Canopy Deficit',
      status: st,
      statusLabel: mapStatusLabel(st),
      crossingYear: 2031,
      severity: 'CRITICAL',
      severityLabel: mapSeverityLabel('CRITICAL'),
      scientificBasis: isAr
        ? 'دراسة نوبري وآخرين (Science Advances) وسجلات ناسا GRACE لمخزون المياه الأرضية.'
        : 'Nobre et al. (Science Advances) & NASA GRACE Terrestrial Water Storage records.',
      observedImpact: isAr
        ? 'فقدان الأنهار الجوية ذاتية التغذية، ما يحوّل الغابة المطيرة دائمة الخضرة إلى سافانا شجيرية متدهورة.'
        : 'Loss of self-sustaining atmospheric aerial rivers, transforming dense moist evergreen broadleaf forest into degraded scrub savanna.',
      adaptationAction: isAr
        ? 'وقف فوري لإزالة الغابات الأولية وإعادة تشجير مكثفة على طول الحدود الزراعية للأمازون.'
        : 'Immediate moratorium on primary rainforest clearing, aggressive reforestation of the Trans-Amazonian agricultural frontier.',
      progressPercent: Math.min(120, Math.round((currentYear >= 2031 ? 105 : 88))),
    };
  } else if (hotspotId === 'great-barrier-reef') {
    const st: AlertStatus = currentYear >= 2026 ? 'TRIGGERED' : 'IMMINENT';
    domainAlert = {
      id: 'catastrophic-bleaching-dhw',
      title: isAr ? 'عتبة نفوق الابيضاض المرجاني الجماعي (>8 أسابيع تسخين)' : 'Mass Coral Bleaching Mortality Threshold (>8 DHW)',
      category: 'Ecosystem & Human',
      categoryLabel: mapCategoryLabel('Ecosystem & Human'),
      thresholdValue: 8.0,
      currentValue: currentYear >= 2026 ? 9.2 : 6.1,
      unit: isAr ? '°C-أسابيع' : '°C-weeks',
      status: st,
      statusLabel: mapStatusLabel(st),
      crossingYear: 2024,
      severity: 'CRITICAL',
      severityLabel: mapSeverityLabel('CRITICAL'),
      scientificBasis: isAr
        ? 'مؤشر أسابيع التسخين الدرجية (DHW) من مرصد الشعاب المرجانية NOAA.'
        : 'NOAA Coral Reef Watch Degree Heating Weeks (DHW) Index.',
      observedImpact: isAr
        ? 'يتجاوز التراكم الحراري متعدد السنوات قدرة التحمل الضوئي لطحالب الشعاب، ما يسبب ابيضاضاً هيكلياً شاملاً.'
        : 'Multi-year thermal accumulation exceeds symbiont zooxanthellae photosynthetic tolerance, triggering pan-regional skeletal bleaching.',
      adaptationAction: isAr
        ? 'اختبار تقنيات تفتيح السحب البحرية والتربية الانتقائية ليرقات مرجانية متحملة للحرارة.'
        : 'Deployment of marine cloud brightening prototypes and selective breeding of thermally resilient larval corals.',
      progressPercent: Math.min(140, Math.round((9.2 / 8.0) * 100)),
    };
  } else if (hotspotId === 'north-atlantic-sst') {
    const st: AlertStatus = currentYear >= 2035 ? 'TRIGGERED' : currentYear >= 2028 ? 'IMMINENT' : 'APPROACHING';
    domainAlert = {
      id: 'amoc-deceleration-threshold',
      title: isAr ? 'تباطؤ الدورة الانقلابية الأطلسية AMOC (>25%)' : 'Atlantic Meridional Overturning Circulation Slowdown (>25%)',
      category: 'Tipping Point',
      categoryLabel: mapCategoryLabel('Tipping Point'),
      thresholdValue: 25.0,
      currentValue: currentYear >= 2035 ? 27.5 : 18.2,
      unit: isAr ? '% تباطؤ' : '% Slowdown',
      status: st,
      statusLabel: mapStatusLabel(st),
      crossingYear: 2033,
      severity: 'CRITICAL',
      severityLabel: mapSeverityLabel('CRITICAL'),
      scientificBasis: isAr
        ? 'دراسات راهمستورف وآخرين وبيانات عوامات شبكة RAPID في شمال الأطلسي.'
        : 'Rahmstorf et al. & RAPID Array Subpolar Buoy Telemetry.',
      observedImpact: isAr
        ? 'تفاقم «البقعة الباردة» في شمال الأطلسي، وزعزعة مسارات العواصف الأوروبية، وتفاقم ارتفاع سطح البحر على الساحل الشرقي الأمريكي.'
        : 'Subpolar North Atlantic "cold blob" intensification, destabilizing European storm tracks and exacerbating US East Coast sea-level rise.',
      adaptationAction: isAr
        ? 'تعزيز الحواجز الساحلية ضد العرام البحري والاستعداد طويل الأمد لعواصف الشتاء.'
        : 'Coastal surge barrier fortification and long-range winter storm defense preparation.',
      progressPercent: Math.min(115, Math.round((currentYear >= 2035 ? 110 : 73))),
    };
  } else if (hotspotId === 'sahara-sahel' || hotspotId === 'lake-chad-basin') {
    const st: AlertStatus = currentYear >= 2025 ? 'TRIGGERED' : 'IMMINENT';
    domainAlert = {
      id: 'desertification-front',
      title: isAr ? 'عجز رطوبة تربة الساحل وتسارع التصحر' : 'Sahelian Soil Moisture Deficit & Desertification Surge',
      category: 'Ecosystem & Human',
      categoryLabel: mapCategoryLabel('Ecosystem & Human'),
      thresholdValue: 30.0,
      currentValue: currentYear >= 2025 ? 33.2 : 24.5,
      unit: isAr ? '% عجز الرطوبة' : '% Moisture Deficit',
      status: st,
      statusLabel: mapStatusLabel(st),
      crossingYear: 2023,
      severity: 'CRITICAL',
      severityLabel: mapSeverityLabel('CRITICAL'),
      scientificBasis: isAr
        ? 'القمر الصناعي NASA SMAP لرطوبة التربة وإطار اتفاقية الأمم المتحدة لمكافحة التصحر.'
        : 'NASA SMAP (Soil Moisture Active Passive) Satellite & UNCCD Desertification Framework.',
      observedImpact: isAr
        ? 'يتجاوز التبخر الهطول الموسمي الشحيح بشدة، ما يسرّع زحف الكثبان الرملية جنوباً.'
        : 'Evaporation heavily outstrips sparse seasonal precipitation, accelerating the southward migration of arid sand dunes.',
      adaptationAction: isAr
        ? 'تعزيز الحزام الأخضر الأفريقي الكبير بالزراعة الحراجية وتثبيت الكثبان الرملية.'
        : 'Reinforce the African Great Green Wall bio-barrier with acacia agroforestry and sand dune fixation.',
      progressPercent: Math.min(130, Math.round((33.2 / 30.0) * 100)),
    };
  } else {
    const st: AlertStatus = currentAnomaly >= 1.8 ? 'TRIGGERED' : currentAnomaly >= 1.4 ? 'IMMINENT' : 'SAFE';
    const sev: AlertSeverity = currentAnomaly >= 1.8 ? 'CRITICAL' : 'HIGH';
    domainAlert = {
      id: 'national-vulnerability-alert',
      title: isAr
        ? `مؤشر الهشاشة المناخية الإقليمية — ${localizedName}`
        : `${localizedName} Regional Climate Vulnerability Benchmark`,
      category: 'Ecosystem & Human',
      categoryLabel: mapCategoryLabel('Ecosystem & Human'),
      thresholdValue: 1.8,
      currentValue: currentAnomaly,
      unit: isAr ? '°C شذوذ' : '°C Anomaly',
      status: st,
      statusLabel: mapStatusLabel(st),
      crossingYear: findAnomalyCrossingYear(item, 1.8),
      severity: sev,
      severityLabel: mapSeverityLabel(sev),
      scientificBasis: isAr
        ? 'الأطلس الإقليمي لتقرير IPCC AR6 وخطط التكيف الوطنية (NAPs).'
        : 'IPCC AR6 Regional Atlas & National Adaptation Plans (NAPs).',
      observedImpact: isAr
        ? 'يغيّر الاحترار المحلي الدورات الهيدرولوجية، ويكثّف إجهاد تبخر التربة، ويضاعف موجات الحر الموسمية القصوى.'
        : 'Localized warming shifts hydrological cycles, intensifying evaporative soil stress and compounding seasonal peak heatwaves.',
      adaptationAction: isAr
        ? 'التحول نحو أصناف بذور مقاومة للجفاف وتحديث شبكات حصاد واحتجاز مياه الأمطار.'
        : 'Transition agricultural baselines toward drought-tolerant seed varietals and upgrade stormwater retention systems.',
      progressPercent: Math.min(140, Math.round((currentAnomaly / 1.8) * 100)),
    };
  }

  if (domainAlert) {
    alerts.push(domainAlert);
  }

  // Count milestones by status
  const criticalCount = alerts.filter((a) => a.status === 'TRIGGERED').length;
  const imminentCount = alerts.filter((a) => a.status === 'IMMINENT').length;
  const approachingCount = alerts.filter((a) => a.status === 'APPROACHING').length;
  const safeCount = alerts.filter((a) => a.status === 'SAFE').length;

  let highestSeverity: AlertSeverity = 'LOW';
  if (criticalCount > 0) highestSeverity = 'CRITICAL';
  else if (imminentCount > 0) highestSeverity = 'HIGH';
  else if (approachingCount > 0) highestSeverity = 'MODERATE';

  let primaryWarningHeadline = '';
  if (isAr) {
    if (criticalCount >= 3) {
      primaryWarningHeadline = `تم تجاوز ${criticalCount} عتبات علمية حرجة بالفعل في عام ${currentYear}`;
    } else if (criticalCount > 0) {
      primaryWarningHeadline = `تفعيل ${criticalCount} عتبة حرجة • ${imminentCount} تحذيرات وشيكة بحلول 2030`;
    } else if (imminentCount > 0) {
      primaryWarningHeadline = `الاقتراب من عتبات حرجة: ${imminentCount} تحذيرات وشيكة خلال 5 سنوات`;
    } else {
      primaryWarningHeadline = 'جميع الحواجز المناخية الأساسية لا تزال دون العتبات الحرجة';
    }
  } else {
    if (criticalCount >= 3) {
      primaryWarningHeadline = `${criticalCount} Critical Scientific Thresholds Already Breached at ${currentYear}`;
    } else if (criticalCount > 0) {
      primaryWarningHeadline = `${criticalCount} Milestone Triggered • ${imminentCount} Imminent Warnings by 2030`;
    } else if (imminentCount > 0) {
      primaryWarningHeadline = `Approaching Critical Thresholds: ${imminentCount} Milestones Imminent Within 5 Years`;
    } else {
      primaryWarningHeadline = 'All Primary Climate Guardrails Maintained Below Critical Thresholds';
    }
  }

  return {
    locationName: localizedName,
    flagEmoji: (item as { flagEmoji?: string }).flagEmoji || '🌍',
    famousLandmark: localizedLandmark,
    currentYear,
    currentMonth,
    anomalyC: currentAnomaly,
    currentTempC,
    criticalCount,
    imminentCount,
    approachingCount,
    safeCount,
    highestSeverity,
    primaryWarningHeadline,
    alerts,
  };
}
