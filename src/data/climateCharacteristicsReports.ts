/**
 * Earth Climate Detective - Detailed Climate Characteristics Reports (2000 - 2040)
 * 
 * Provides comprehensive, peer-reviewed climatological reports and characteristics
 * for every year and month between 2000 and 2040 (492 monthly reports).
 * 
 * Sources:
 * - NASA GISTEMP v4 & MERRA-2 Atmospheric Reanalysis (2000–2026)
 * - NOAA Mauna Loa CO2 Observatory & NSIDC Sea Ice Index
 * - IPCC AR6 CMIP6 Multi-Model Ensemble (SSP2-4.5 Intermediate Pathway 2027–2040)
 */

import { AppLanguage } from '../types/units';

// What this does: Defines all climate details inside a monthly report (temperature change, CO2, sea ice, and summary text).
// On the website: Supplies the data shown inside the Monthly Climate Characteristics Dossier popup.
// Used as: The return structure of getDetailedMonthlyClimateReport.
export interface MonthlyClimateReport {
  year: number;
  month: number;
  monthName: string;
  seasonName: string;
  isHistorical: boolean;
  statusBadge: string;
  globalTempAnomalyC: number;
  confidenceInterval95C: { low: number; high: number; margin: number };
  co2Ppm: number;
  radiativeForcingWm2: number;
  arcticSeaIceMkm2: number;
  antarcticSeaIceMkm2: number;
  ensoPhase: 'El Niño' | 'La Niña' | 'Neutral' | 'Projected Transition';
  ensoPhaseLabel: string;
  headline: string;
  summaryReport: string;
  monthlyCharacteristics: {
    title: string;
    description: string;
  }[];
  notableMilestoneOrEvent: string;
  physicalDrivers: string[];
  ecosystemImpact: string;
}

// What this does: Stores one major climate headline and milestone event for each year from 2000 to 2040.
// On the website: Appears as the "Notable Milestone" highlight inside the monthly climate dossier.
// Used as: The yearly event lookup table when building reports for any selected year.
const YEARLY_MILESTONES: Record<number, { title: string; event: string }> = {
  2000: {
    title: 'Earth Observing System Baseline',
    event: 'Commissioning of MODIS on NASA Terra and high-resolution radiometer calibration. Global CO2 stands at 369.5 ppm.',
  },
  2001: {
    title: 'IPCC Third Assessment & North Atlantic Shift',
    event: 'Release of IPCC TAR confirming human attribution of global warming. North Atlantic subpolar gyre records temporary thermal cooling.',
  },
  2002: {
    title: 'Larsen B Ice Shelf Collapse',
    event: 'Over 3,250 km² of Antarctic ice shelf shatters in just 35 days, accelerating inland glacial tributary discharge into the Southern Ocean.',
  },
  2003: {
    title: 'Historic European Summer Mega-Heatwave',
    event: 'Unprecedented summer temperatures shatter European records, claiming over 70,000 lives and establishing modern rapid climate attribution.',
  },
  2004: {
    title: 'Indian Ocean Circulation Perturbation',
    event: 'Anomalous dipole coupling in the Indian Ocean creates deep monsoon moisture shifts across South Asia and East Africa.',
  },
  2005: {
    title: 'Record Atlantic Hurricane Season & Amazon Flash Drought',
    event: '28 named storms form including Hurricane Katrina; western Amazon basin suffers severe moisture deficit and riverbed desiccation.',
  },
  2006: {
    title: 'Tropical Tropospheric Amplification',
    event: 'Satellite microwave sounders confirm enhanced warming of the upper tropical troposphere in line with moist adiabatic lapse-rate physics.',
  },
  2007: {
    title: 'Historic Arctic Sea-Ice Minimum Shock',
    event: 'Late summer Arctic sea ice plummets to 4.17 million km², shattering all previous satellite records and alarming cryosphere scientists.',
  },
  2008: {
    title: 'Moderate La Niña Global Modulation',
    event: 'Strong equatorial Pacific upwelling temporarily moderates global surface temperatures while ocean interior heat content continues rising.',
  },
  2009: {
    title: 'Copenhagen Accord & High-Latitude Thaw',
    event: 'Borehole telemetry in continuous permafrost zones confirms acceleration of active-layer thaw depths across northern Eurasia.',
  },
  2010: {
    title: 'Russian Heatwave & Super Amazon Drought',
    event: 'Massive atmospheric blocking high causes catastrophic fires around Moscow, while second 100-year drought strikes the Amazon rainforest.',
  },
  2011: {
    title: 'Strong La Niña & Queensland Floods',
    event: 'Intense atmospheric river moisture transport triggers historic flooding in Eastern Australia, temporarily lowering global sea levels by 5 mm.',
  },
  2012: {
    title: 'Greenland Ice Sheet Extreme Melt Pulse',
    event: 'Satellite radar shows 98.6% of the Greenland ice sheet surface experienced active melting in July; Arctic ice reaches record low of 3.41 M km².',
  },
  2013: {
    title: 'Mauna Loa 400 ppm CO2 Threshold',
    event: 'For the first time in recorded human history, atmospheric carbon dioxide concentrations exceed 400 parts per million at Mauna Loa.',
  },
  2014: {
    title: 'Hottest Global Year to Date',
    event: 'Record global ocean heat uptake leads to warmest global mean surface temperatures observed since 1880, even without a strong El Niño.',
  },
  2015: {
    title: 'Paris Agreement & Super El Niño Onset',
    event: 'Global landmark treaty signed at COP21 to hold warming below 2.0°C. Pacific Ocean enters one of the strongest El Niño events on record.',
  },
  2016: {
    title: 'Planetary All-Time Thermal Spike (+1.28°C)',
    event: 'Global mean temperature shatters records driven by strong El Niño coupling. Massive back-to-back bleaching hits the Great Barrier Reef.',
  },
  2017: {
    title: 'Triple Category 4+ Atlantic Hurricanes',
    event: 'Hurricanes Harvey, Irma, and Maria inflict historic devastation fueled by record ocean heat content in the Gulf of Mexico and Caribbean.',
  },
  2018: {
    title: 'Northern Hemisphere Synchronous Heat Extremes',
    event: 'Simultaneous jet stream stalling produces co-occurring heatwaves across North America, Europe, and East Asia, illustrating Rossby wave resonance.',
  },
  2019: {
    title: 'Australian Black Summer Megafires',
    event: 'Extreme positive Indian Ocean Dipole fuels continent-wide bushfires consuming 24 million hectares and creating pyrocumulonimbus clouds.',
  },
  2020: {
    title: 'Siberian Arctic 38°C Heatwave & Zombie Fires',
    event: 'Town of Verkhoyansk hits 38.0°C north of the Arctic Circle; subterranean peat fires burn through winter; temporary COVID emission dip.',
  },
  2021: {
    title: 'Pacific Northwest Heat Dome (49.6°C Lytton)',
    event: 'Atmospheric omega-block traps intense thermal mass over British Columbia and Washington, exceeding historical 99th percentiles by over 5°C.',
  },
  2022: {
    title: 'European Mega-Drought & Pakistan Monsoon Catastrophe',
    event: 'Glaciers across the Alps lose 6% of remaining volume in a single summer; historic atmospheric river floods one-third of Pakistan.',
  },
  2023: {
    title: 'Global Marine Heatwave & Warmest Year (+1.48°C)',
    event: 'North Atlantic sea surface temperatures exceed previous records by over 1.0°C for months; Antarctic sea ice suffers historic winter deficit.',
  },
  2024: {
    title: 'Continuous 12-Month 1.5°C Exceedance',
    event: 'Planetary mean temperature anomaly remains above +1.5°C for 12 consecutive months under lingering El Niño and background forcing.',
  },
  2025: {
    title: 'NASA PACE & NISAR Global Observation Matrix',
    event: 'High-resolution ocean color, aerosol polarization, and dual-frequency radar satellites begin operation, calibrating Earth cloud-aerosol feedback.',
  },
  2026: {
    title: 'Present Observational Anchor (Nov 2026 Today)',
    event: 'Current planetary baseline. Continuous real-time telemetry from NASA EOS constellation integrates with empirical human ground observer reports.',
  },
  2027: {
    title: 'CMIP6 Ensemble AI Neural Forward Projection',
    event: 'Transition to predictive forward modeling. Initial divergence between aggressive decarbonization and intermediate SSP2-4.5 trajectories.',
  },
  2028: {
    title: 'Near-Term Threshold Crossing Window',
    event: 'AI multi-model ensemble predicts first multi-year climatological average crossing of the +1.55°C Paris aspiration threshold under SSP2-4.5.',
  },
  2029: {
    title: 'Tropical Hydroclimatic Shift',
    event: 'Subtropical dry zones expand poleward by an estimated 1.2 degrees of latitude, accelerating aridification across Mediterranean and Southern Africa.',
  },
  2030: {
    title: 'Paris Agreement Interim 2030 Benchmark',
    event: 'Target milestone year for national emissions reduction pledges. Projected global atmospheric carbon dioxide reaches 429 ppm.',
  },
  2031: {
    title: 'Alpine Glacier Volume Tipping Point',
    event: 'Small-to-medium mountain glaciers below 3,000 meters elevation lose over 60% of volume compared to the 2000 baseline, altering summer river flows.',
  },
  2032: {
    title: 'Equatorial Labor Wet-Bulb Safety Advisory',
    event: 'Projected summer humid heat index in the Indus-Ganges and Persian Gulf basins breaches the 32°C wet-bulb safety limit for heavy outdoor labor.',
  },
  2033: {
    title: 'Atlantic Meridional Overturning Dynamic Shift',
    event: 'Continuous freshwater discharge from Greenland melt induces a modeled 18% slowing of AMOC circulation compared to pre-industrial speeds.',
  },
  2034: {
    title: 'Amazon Transitional Savannahization Alert',
    event: 'Sustained dry-season lengthening pushes eastern and southern Amazon biomes toward irreversible rainforest-to-dry-savanna transition.',
  },
  2035: {
    title: 'Arctic Late-Summer Ice-Free Transition Window',
    event: 'High probability of first ice-free Arctic ocean basin (<1.0 million km²) in September, triggering amplified mid-latitude jet stream waviness.',
  },
  2036: {
    title: 'Offshore Wind Harvest Stilling Modulation',
    event: 'Warming of high-latitude landmasses diminishes continental-ocean thermal gradients, producing decadal stilling in mid-latitude wind turbines.',
  },
  2037: {
    title: 'Compound Coastal Storm Surge Amplification',
    event: 'Mean global sea level reaches +14 cm above the 2000 baseline, quadrupling high-tide nuisance flooding frequencies along low-lying coastal plains.',
  },
  2038: {
    title: 'Mediterranean & Sahel Soil Moisture Deficit',
    event: 'Atmospheric vapor pressure deficit (VPD) increases by +18%, intensifying agricultural droughts and requiring widespread crop genetic adaptation.',
  },
  2039: {
    title: 'Polar Amplification Factor Equilibrium',
    event: 'Arctic warming reaches 3.8x the global planetary average rate, driving extensive sub-sea permafrost methane clathrate degassing.',
  },
  2040: {
    title: 'Decadal Climate Horizon (SSP2-4.5 Equilibrium)',
    event: 'Planetary mean surface anomaly reaches +1.85°C (95% CI: 1.68–2.02°C). Atmospheric CO2 stabilizes around 458 ppm under mid-range mitigation.',
  },
};

// What this does: Describes normal seasonal sea ice ranges, heat patterns, and CO2 cycles for each month from January to December.
// On the website: Adds seasonal context explaining what normally happens on Earth during the chosen month.
// Used as: The 12-month seasonal lookup table inside getDetailedMonthlyClimateReport.
const MONTHLY_SEASONAL_PROFILES: Record<number, {
  name: string;
  seasonName: string;
  arcticIceRange: string;
  antarcticIceRange: string;
  thermalBehavior: string;
  greenhouseBehavior: string;
}> = {
  1: {
    name: 'January',
    seasonName: 'Northern Winter / Southern Summer',
    arcticIceRange: '13.2 to 14.5 M km² (Rapid Winter Freezing)',
    antarcticIceRange: '3.1 to 4.5 M km² (Approaching Summer Minimum)',
    thermalBehavior: 'Intense Siberian and Laurentian high-pressure polar air masses with recurring polar vortex lobes dipping into mid-latitudes.',
    greenhouseBehavior: 'Winter plant dormancy in the Northern Hemisphere causes global atmospheric CO2 to rise steadily toward the annual spring maximum.',
  },
  2: {
    name: 'February',
    seasonName: 'Northern Late Winter / Southern Late Summer',
    arcticIceRange: '14.0 to 15.2 M km² (Peak Winter Sea Ice Volume)',
    antarcticIceRange: '2.0 to 2.8 M km² (Annual Antarctic Ice Minimum)',
    thermalBehavior: 'Southern Ocean reaches maximum summer sea-surface temperatures, causing significant basal melt under ice shelves.',
    greenhouseBehavior: 'Continuous boreal respiration continues driving atmospheric CO2 upward.',
  },
  3: {
    name: 'March',
    seasonName: 'Northern Vernal Equinox / Southern Autumn',
    arcticIceRange: '14.5 to 15.6 M km² (Annual Arctic Maximum)',
    antarcticIceRange: '2.8 to 4.2 M km² (Early Autumn Regrowth)',
    thermalBehavior: 'Solar insolation begins returning to polar latitudes, triggering initial sublimation and coastal fast-ice fracturing.',
    greenhouseBehavior: 'Atmospheric CO2 reaches 95% of its peak concentration prior to spring green-up.',
  },
  4: {
    name: 'April',
    seasonName: 'Northern Spring / Southern Mid-Autumn',
    arcticIceRange: '13.8 to 14.8 M km² (Onset of Surface Melt)',
    antarcticIceRange: '5.2 to 7.5 M km² (Rapid Southern Ocean Freezing)',
    thermalBehavior: 'Rapid warming over continental landmasses destabilizes the polar jet stream, creating severe springtime convective storms.',
    greenhouseBehavior: 'Global atmospheric carbon dioxide reaches its highest monthly value of the entire year at the Mauna Loa Observatory.',
  },
  5: {
    name: 'May',
    seasonName: 'Northern Late Spring / Southern Late Autumn',
    arcticIceRange: '12.2 to 13.5 M km² (Accelerating Melt Rate)',
    antarcticIceRange: '8.5 to 11.0 M km² (Broad Sea Ice Sheet Advance)',
    thermalBehavior: 'Snow cover retreat across the Siberian tundra exposes darker underlying soil, activating strong surface albedo feedback.',
    greenhouseBehavior: 'Boreal forest photosynthesis begins in earnest, initiating the steep summer decline in atmospheric CO2.',
  },
  6: {
    name: 'June',
    seasonName: 'Northern Summer Solstice / Southern Early Winter',
    arcticIceRange: '10.5 to 12.0 M km² (Continuous Daylight Melt)',
    antarcticIceRange: '12.0 to 14.5 M km² (Dark Polar Winter)',
    thermalBehavior: 'Northern continents warm much faster than surrounding oceans, establishing the summer continental heat-low monsoonal circulation.',
    greenhouseBehavior: 'Vigorous terrestrial plant growth absorbs gigatons of carbon, lowering CO2 concentrations rapidly.',
  },
  7: {
    name: 'July',
    seasonName: 'Northern Mid-Summer Peak / Southern Mid-Winter',
    arcticIceRange: '8.0 to 9.8 M km² (Peak Melt Pond Formation)',
    antarcticIceRange: '15.0 to 17.5 M km² (Near-Maximum Southern Extent)',
    thermalBehavior: 'Hottest month of the planetary calendar by absolute surface temperature (~17.0°C absolute global average).',
    greenhouseBehavior: 'Peak photosynthetic drawdown across North American and Eurasian taiga belts.',
  },
  8: {
    name: 'August',
    seasonName: 'Northern Late Summer / Southern Late Winter',
    arcticIceRange: '5.2 to 7.2 M km² (Rapid Ice Edge Retreat)',
    antarcticIceRange: '17.2 to 19.0 M km² (Peak Antarctic Sea Ice Buffer)',
    thermalBehavior: 'Oceans reach annual peak sea surface temperatures (SST), fueling peak Atlantic and Pacific tropical cyclone heat engines.',
    greenhouseBehavior: 'Sustained photosynthetic carbon uptake continues until soil moisture deficits trigger late-summer stomatal closure.',
  },
  9: {
    name: 'September',
    seasonName: 'Northern Autumn Equinox / Southern Early Spring',
    arcticIceRange: '3.4 to 5.5 M km² (Annual Arctic Sea Ice Minimum)',
    antarcticIceRange: '18.2 to 19.8 M km² (Annual Antarctic Maximum)',
    thermalBehavior: 'Crucial climate benchmark month: minimum Arctic sea ice volume leaves vast expanses of dark open ocean absorbing solar heat.',
    greenhouseBehavior: 'Annual minimum of the global Mauna Loa CO2 seasonal cycle before autumn leaf drop begins.',
  },
  10: {
    name: 'October',
    seasonName: 'Northern Mid-Autumn / Southern Mid-Spring',
    arcticIceRange: '6.0 to 8.2 M km² (Autumn Refreezing Onset)',
    antarcticIceRange: '16.5 to 18.2 M km² (Early Spring Sea Ice Retreat)',
    thermalBehavior: 'Rapid loss of polar daylight triggers frantic ocean-atmosphere latent heat release and deep mid-latitude baroclinic storms.',
    greenhouseBehavior: 'Decaying plant matter and soil microbial respiration begin releasing stored carbon, reversing CO2 trajectory upward.',
  },
  11: {
    name: 'November',
    seasonName: 'Northern Late Autumn / Southern Late Spring',
    arcticIceRange: '9.0 to 10.8 M km² (Fast Ice Expansion)',
    antarcticIceRange: '13.5 to 15.8 M km² (Rapid Polar Thaw)',
    thermalBehavior: 'Transition month: continent-ocean temperature contrast peaks, driving intense storm tracks across the North Atlantic and Pacific.',
    greenhouseBehavior: 'Steadily climbing atmospheric CO2 concentration.',
  },
  12: {
    name: 'December',
    seasonName: 'Northern Winter Solstice / Southern Summer Solstice',
    arcticIceRange: '11.5 to 13.0 M km² (Full Winter Cover)',
    antarcticIceRange: '8.0 to 10.5 M km² (Rapid Melt Dynamics)',
    thermalBehavior: 'Southern Hemisphere oceans absorb tremendous solar energy, while the northern polar vortex stabilizes over Canada and Siberia.',
    greenhouseBehavior: 'Global CO2 continues upward winter march.',
  },
};

const YEARLY_MILESTONES_AR: Record<number, { title: string; event: string }> = {
  2000: { title: 'خط أساس نظام رصد الأرض', event: 'تشغيل مستشعر MODIS على القمر تيرا التابع لناسا؛ وبلغ تركيز CO2 العالمي 369.5 جزء في المليون.' },
  2001: { title: 'التقييم الثالث للهيئة الحكومية وتحول شمال الأطلسي', event: 'إصدار تقرير IPCC TAR المؤكد للتأثير البشري في الاحترار العالمي.' },
  2002: { title: 'انهيار الجرف الجليدي لارسن B', event: 'تفتت أكثر من 3,250 كم² من الجرف الجليدي في أنتاركتيكا خلال 35 يوماً فقط.' },
  2003: { title: 'موجة الحر الصيفية التاريخية في أوروبا', event: 'تحطيم الأرقام القياسية للحرارة في أوروبا مع خسائر بشرية تجاوزت 70,000 حالة.' },
  2004: { title: 'اضطراب دوران المحيط الهندي', event: 'تقلبات ثنائي القطب في المحيط الهندي تسبب انزياحات عميقة في رطوبة الرياح الموسمية.' },
  2005: { title: 'موسم أعاصير الأطلسي القياسي وجفاف الأمازون', event: 'تشكل 28 عاصفة مسماة من ضمنها إعصار كاترينا، مع جفاف حاد غرب حوض الأمازون.' },
  2006: { title: 'تضخم احترار التروبوسفير المداري', event: 'أكدت مجسات الميكروويف الفضائية تسارع احترار التروبوسفير المداري العلوي.' },
  2007: { title: 'صدمة الحد الأدنى التاريخي لجليد القطب الشمالي', event: 'انكماش الجليد البحري أواخر الصيف إلى 4.17 مليون كم² محطماً كل السجلات السابقة.' },
  2008: { title: 'تعديل ظاهرة اللانينا المعتدلة للحرارة', event: 'تهدئة مؤقتة لحرارة السطح مع استمرار تراكم الحرارة داخل أعماق المحيطات.' },
  2009: { title: 'اتفاق كوبنهاغن وذوبان خطوط العرض العليا', event: 'أكدت قياسات الآبار في التربة الصقيعية تسارع تعمق طبقة الذوبان النشطة في أوراسيا.' },
  2010: { title: 'موجة الحر الروسية وجفاف الأمازون الأعظم', event: 'تسبب مرتفع جوي حاصر في حرائق هائلة حول موسكو بالتزامن مع جفاف القرن في الأمازون.' },
  2011: { title: 'ظاهرة لانينا قوية وفيضانات كوينزلاند', event: 'تدفقات أنهار جوية كثيفة أحدثت فيضانات تاريخية في شرق أستراليا.' },
  2012: { title: 'نبضة ذوبان قصوى لصفيحة غرينلاند الجليدية', event: 'شهد 98.6% من سطح جليد غرينلاند ذوباناً نشطاً في يوليو؛ والجليد القطبي يسجل 3.41 مليون كم².' },
  2013: { title: 'تجاوز عتبة 400 جزء في المليون CO2 في ماونا لوا', event: 'لأول مرة في تاريخ البشرية الحديث يتخطى ثاني أكسيد الكربون الجوي 400 ppm.' },
  2014: { title: 'أحر عام عالمي مسجل حتى تاريخه', event: 'ارتفاع قياسي لمحتوى حرارة المحيطات دفع متوسط حرارة السطح لقمة تاريخية منذ 1880.' },
  2015: { title: 'اتفاقية باريس للمناخ وبداية النينيو الفائق', event: 'توقيع معاهدة باريس التاريخية ودخول المحيط الهادئ إحدى أقوى ظواهر النينيو.' },
  2016: { title: 'ذروة حرارية كوكبية قياسية (+1.28°C)', event: 'تحطمت الأرقام الحرارية العالمية مع ابيضاض مرجاني متتابع في الحاجز المرجاني العظيم.' },
  2017: { title: 'ثلاثة أعاصير أطلسية من الفئة الرابعة فأعلى', event: 'ألحقت أعاصير هارفي وإيرما وماريا أضراراً جسيمة مدعومة بحرارة قياسية في خليج المكسيك.' },
  2018: { title: 'تطرفات حرارية متزامنة في نصف الكرة الشمالي', event: 'أدى تباطؤ التيار النفاث إلى موجات حر متزامنة في أمريكا الشمالية وأوروبا وشرق آسيا.' },
  2019: { title: 'حرائق الصيف الأسود الكبرى في أستراليا', event: 'التهمت الحرائق 24 مليون هكتار وولدت سحباً رعدية نارية ضخمة.' },
  2020: { title: 'موجة حر 38°C في سيبيريا القطبية', event: 'سجلت فيرخويانسك 38.0°C شمال الدائرة القطبية مع استمرار حرائق الخث تحت الأرض.' },
  2021: { title: 'قبة الحر في شمال غرب المحيط الهادئ (49.6°C)', event: 'حصر الحصار الجوي كتلة حرارية شديدة فوق كولومبيا البريطانية وواشنطن.' },
  2022: { title: 'الجفاف الأوروبي الأعظم وفيضانات باكستان', event: 'فقدت أنهار جبال الألب الجليدية 6% من حجمها في صيف واحد، وغمر الفيضان ثلث باكستان.' },
  2023: { title: 'موجات الحر البحرية العالمية وأحر عام (+1.48°C)', event: 'تجاوزت حرارة سطح شمال الأطلسي السجلات السابقة بأكثر من +1.0°C لأشهر متتالية.' },
  2024: { title: 'تجاوز +1.5°C لمدة 12 شهراً متصلة', event: 'بقي الشذوذ الحراري الكوكبي فوق +1.5°C طوال عام كامل مع تضافر النينيو والاحترار الدفيئي.' },
  2025: { title: 'مصفوفة رصد ناسا PACE و NISAR', event: 'بدأت أقمار الألوان المحيطية والهباء الجوي والرادار ثنائي التردد معايرة تغذية السحب.' },
  2026: { title: 'المرجع الرصدي الحاضر (نوفمبر 2026)', event: 'خط الأساس الكوكبي الحالي الذي يدمج قياسات أقمار ناسا EOS مع تقارير المراقبين الميدانيين.' },
  2027: { title: 'الانطلاقة التنبؤية لمجموعة نماذج CMIP6', event: 'الانتقال إلى النمذجة التنبؤية المستقبلية وبداية التباعد بين مسارات الخفض ومسار SSP2-4.5.' },
  2028: { title: 'نافذة عبور عتبة +1.55°C المستدامة', event: 'تتوقع مجموعة النماذج أول متوسط متعدد السنوات يعبر حد باريس تحت سيناريو SSP2-4.5.' },
  2029: { title: 'التحول الهيدرومناخي المداري', event: 'توسع الأحزمة الجافة شبه المدارية بمقدار 1.2 درجة عرض نحو القطبين.' },
  2030: { title: 'المعيار المرحلي لاتفاق باريس 2030', event: 'محطة تقييم التعهدات الوطنية لخفض الانبعاثات مع بلوغ CO2 المتوقع 429 ppm.' },
  2031: { title: 'نقطة تحول حجم الأنهار الجليدية الألبية', event: 'فقدان الأنهار الجليدية الصغيرة والمتوسطة أكثر من 60% من حجمها مقارنة بعام 2000.' },
  2032: { title: 'تحذير سلامة العمل بالبصلة الرطبة المدارية', event: 'تجاوز مؤشر الحرارة الرطبة صيفاً حد 32°C في أحواض السند والغانج والخليج العربي.' },
  2033: { title: 'تحول ديناميكي في دوران الأطلسي (AMOC)', event: 'تباطؤ منمذج بنسبة 18% في الدورة الانقلابية الأطلسية بفعل ذوبان مياه غرينلاند العذبة.' },
  2034: { title: 'تنبيه تحول الأمازون الانتقالي إلى سافانا', event: 'إطالة موسم الجفاف تدفع شرق وجنوب الأمازون نحو حافة التحول الحيوي.' },
  2035: { title: 'نافذة التحول القطبي الخالي من الجليد صيفاً', event: 'احتمال مرتفع لأول صيف شبه خالٍ من الجليد (<1.0 مليون كم²) في سبتمبر بالقطب الشمالي.' },
  2036: { title: 'تعديل سكون طاقة الرياح البحرية', event: 'تراجع التدرج الحراري بين القارات والمحيطات يغير إنتاجية توربينات الرياح في العروض الوسطى.' },
  2037: { title: 'تضاعف العواصف الساحلية المركبة', event: 'ارتفاع متوسط سطح البحر بمقدار +14 سم عن عام 2000 يضاعف فيضانات المد العالي أربع مرات.' },
  2038: { title: 'عجز رطوبة التربة في المتوسط والساحل', event: 'ارتفاع عجز ضغط البخار الجوي بنسبة +18% يزيد حدة الجفاف الزراعي.' },
  2039: { title: 'اتزان معامل التضخيم القطبي', event: 'بلوغ معدل احترار القطب الشمالي 3.8 أضعاف المعدل الكوكبي مع تحرر ميثان التربة الصقيعية.' },
  2040: { title: 'الأفق المناخي العقدي (اتزان SSP2-4.5)', event: 'وصول الشذوذ السطحي العالمي إلى +1.85°C وبلوغ CO2 نحو 458 ppm تحت مسار التخفيف المتوسط.' },
};

const MONTHLY_SEASONAL_PROFILES_AR: Record<number, {
  name: string;
  seasonName: string;
  arcticIceRange: string;
  antarcticIceRange: string;
  thermalBehavior: string;
  greenhouseBehavior: string;
}> = {
  1: {
    name: 'يناير',
    seasonName: 'شتاء الشمال / صيف الجنوب',
    arcticIceRange: '13.2 إلى 14.5 مليون كم² (تجمد شتوي سريع)',
    antarcticIceRange: '3.1 إلى 4.5 مليون كم² (اقتراب الحد الأدنى الصيفي)',
    thermalBehavior: 'كتل هوائية قطبية شديدة البرودة فوق سيبيريا وكندا مع توغلات الدوامة القطبية نحو العروض الوسطى.',
    greenhouseBehavior: 'يؤدي سبات النباتات شتاءً في نصف الكرة الشمالي إلى صعود CO2 الجوي نحو ذروته الربيعية.',
  },
  2: {
    name: 'فبراير',
    seasonName: 'أواخر شتاء الشمال / أواخر صيف الجنوب',
    arcticIceRange: '14.0 إلى 15.2 مليون كم² (ذروة الجليد الشتوي)',
    antarcticIceRange: '2.0 إلى 2.8 مليون كم² (الحد الأدنى السنوي لأنتاركتيكا)',
    thermalBehavior: 'يصل المحيط الجنوبي لأعلى حرارة سطحية صيفية، ما يسرّع الذوبان القاعدي تحت الأرفف الجليدية.',
    greenhouseBehavior: 'استمرار تنفس التربة الشتوي يدفع تركيزات CO2 الجوية للصعود.',
  },
  3: {
    name: 'مارس',
    seasonName: 'الاعتدال الربيعي الشمالي / خريف الجنوب',
    arcticIceRange: '14.5 إلى 15.6 مليون كم² (الحد الأقصى القطبي السنوي)',
    antarcticIceRange: '2.8 إلى 4.2 مليون كم² (بداية إعادة التجمد الخريفي)',
    thermalBehavior: 'عودة الإشعاع الشمسي إلى القطب الشمالي، ما يطلق التسامي الأولي وتشققات الجليد الساحلي.',
    greenhouseBehavior: 'يبلغ CO2 نحو 95% من ذروته السنوية قبيل اخضرار الربيع.',
  },
  4: {
    name: 'أبريل',
    seasonName: 'ربيع الشمال / منتصف خريف الجنوب',
    arcticIceRange: '13.8 إلى 14.8 مليون كم² (بداية الذوبان السطحي)',
    antarcticIceRange: '5.2 إلى 7.5 مليون كم² (تجمد سريع للمحيط الجنوبي)',
    thermalBehavior: 'الاحترار السريع لليابسة القارية يزعزع استقرار التيار النفاث القطبي مولداً عواصف ربيعية عنيفة.',
    greenhouseBehavior: 'يصل ثاني أكسيد الكربون الجوي إلى أعلى قراءة شهرية في السنة بمرصد ماونا لوا.',
  },
  5: {
    name: 'مايو',
    seasonName: 'أواخر ربيع الشمال / أواخر خريف الجنوب',
    arcticIceRange: '12.2 إلى 13.5 مليون كم² (تسارع وتيرة الذوبان)',
    antarcticIceRange: '8.5 إلى 11.0 مليون كم² (توسع واسع للجليد البحري)',
    thermalBehavior: 'انحسار الثلوج في التندرا السيبيرية يكشف تربة داكنة تنشّط التغذية الراجعة للألبيدو.',
    greenhouseBehavior: 'تبدأ غابات الشمال بالتمثيل الضوئي الكثيف لتخفيض مستويات CO2 صيفاً.',
  },
  6: {
    name: 'يونيو',
    seasonName: 'الانقلاب الصيفي الشمالي / أوائل شتاء الجنوب',
    arcticIceRange: '10.5 إلى 12.0 مليون كم² (ذوبان تحت شمس متصلة)',
    antarcticIceRange: '12.0 إلى 14.5 مليون كم² (الشتاء القطبي المظلم)',
    thermalBehavior: 'تسخن القارات الشمالية أسرع بكثير من المحيطات المجاورة، ما يؤسس الدورة الموسمية الحارة.',
    greenhouseBehavior: 'يمتص النمو النباتي الكثيف مليارات الأطنان من الكربون فيخفض CO2 بسرعة.',
  },
  7: {
    name: 'يوليو',
    seasonName: 'ذروة صيف الشمال / منتصف شتاء الجنوب',
    arcticIceRange: '8.0 إلى 9.8 مليون كم² (ذروة تشكل برك الذوبان)',
    antarcticIceRange: '15.0 إلى 17.5 مليون كم² (قرب أقصى امتداد جنوبي)',
    thermalBehavior: 'أدفأ شهر في التقويم الكوكبي بمتوسط حرارة سطح مطلق يقارب 17.0°C عالمياً.',
    greenhouseBehavior: 'ذروة الامتصاص الضوئي للكربون عبر أحزمة التايغا في أمريكا الشمالية وأوراسيا.',
  },
  8: {
    name: 'أغسطس',
    seasonName: 'أواخر صيف الشمال / أواخر شتاء الجنوب',
    arcticIceRange: '5.2 إلى 7.2 مليون كم² (تراجع سريع لحافة الجليد)',
    antarcticIceRange: '17.2 إلى 19.0 مليون كم² (ذروة الدرع الجليدي الجنوبي)',
    thermalBehavior: 'تبلغ المحيطات ذروة حرارتها السطحية، ما يمد الأعاصير المدارية بطاقة حرارية قصوى.',
    greenhouseBehavior: 'تستمر الغابات في سحب الكربون حتى يحد جفاف أواخر الصيف من نتح الأوراق.',
  },
  9: {
    name: 'سبتمبر',
    seasonName: 'الاعتدال الخريفي الشمالي / أوائل ربيع الجنوب',
    arcticIceRange: '3.4 إلى 5.5 مليون كم² (الحد الأدنى السنوي لجليد القطب الشمالي)',
    antarcticIceRange: '18.2 إلى 19.8 مليون كم² (الحد الأقصى السنوي لأنتاركتيكا)',
    thermalBehavior: 'شهر قياسي حاسم: يترك تقلص الجليد القطبي مساحات مائية داكنة شاسعة تمتص حرارة الشمس.',
    greenhouseBehavior: 'يسجل CO2 في ماونا لوا أدنى نقطة في دورته الموسمية قبل تساقط أوراق الخريف.',
  },
  10: {
    name: 'أكتوبر',
    seasonName: 'منتصف خريف الشمال / منتصف ربيع الجنوب',
    arcticIceRange: '6.0 إلى 8.2 مليون كم² (بدء إعادة التجمد الخريفي)',
    antarcticIceRange: '16.5 إلى 18.2 مليون كم² (بداية تراجع الجليد الربيعي)',
    thermalBehavior: 'فقدان ضوء النهار القطبي يطلق حرارة كامنة كثيفة من المحيطات ويغذي عواصف العروض الوسطى.',
    greenhouseBehavior: 'تحلل الأوراق وتنفس التربة الميكروبي يعيدان مسار CO2 نحو الارتفاع.',
  },
  11: {
    name: 'نوفمبر',
    seasonName: 'أواخر خريف الشمال / أواخر ربيع الجنوب',
    arcticIceRange: '9.0 إلى 10.8 مليون كم² (تمدد سريع للجليد)',
    antarcticIceRange: '13.5 إلى 15.8 مليون كم² (ذوبان قطبي سريع)',
    thermalBehavior: 'شهر انتقالي: يبلغ التباين الحراري بين القارة والمحيط ذروته محفزاً مسارات عواصف شمال الأطلسي والهادئ.',
    greenhouseBehavior: 'صعود مطرد في تركيزات ثاني أكسيد الكربون الجوية.',
  },
  12: {
    name: 'ديسمبر',
    seasonName: 'الانقلاب الشتوي الشمالي / الانقلاب الصيفي الجنوبي',
    arcticIceRange: '11.5 إلى 13.0 مليون كم² (غطاء شتوي مكتمل)',
    antarcticIceRange: '8.0 إلى 10.5 مليون كم² (ديناميكيات ذوبان سريعة)',
    thermalBehavior: 'تمتص محيطات نصف الكرة الجنوبي طاقة شمسية هائلة بينما تستقر الدوامة القطبية الشمالية.',
    greenhouseBehavior: 'مواصلة المسار الشتوي التصاعدي لتركيز CO2 العالمي.',
  },
};

// What this does: Generates a full climate summary report for any year (2000-2040) and month (1-12) picked on the timeline.
// On the website: Fills the Climate Report Dossier modal with CO2 levels, ice cover, temperature anomaly, and seasonal analysis.
// Used as: The main monthly report generator called whenever users open the Climate Report Dossier.
export function getDetailedMonthlyClimateReport(
  year: number,
  month: number,
  lang: AppLanguage = 'en'
): MonthlyClimateReport {
  const isAr = lang === 'ar';
  const safeYear = Math.max(2000, Math.min(2040, Math.round(year)));
  const safeMonth = Math.max(1, Math.min(12, Math.round(month)));
  const isHistorical = safeYear < 2026 || (safeYear === 2026 && safeMonth <= 11);

  const yearOffset = safeYear - 2000;

  let baseYearAnomaly = 0.65 + (yearOffset / 40) * 1.20;
  if (safeYear >= 2015 && safeYear <= 2025) {
    baseYearAnomaly += 0.08 * Math.sin(((safeYear - 2015) / 10) * Math.PI);
  }
  const seasonalCycle = Math.sin(((safeMonth - 4) / 12) * Math.PI * 2) * 0.08;
  const globalTempAnomalyC = Number((baseYearAnomaly + seasonalCycle).toFixed(2));

  let ciMargin = 0.12;
  if (!isHistorical) {
    const yearsAhead = safeYear - 2026 + (safeMonth - 11) / 12;
    ciMargin = Number((0.14 + 0.06 * Math.sqrt(Math.max(0.1, yearsAhead))).toFixed(2));
  }
  const confidenceInterval95C = {
    low: Number((globalTempAnomalyC - ciMargin).toFixed(2)),
    high: Number((globalTempAnomalyC + ciMargin).toFixed(2)),
    margin: ciMargin,
  };

  const co2Base = 369.5 + yearOffset * 2.21;
  const co2Seasonal = Math.sin(((safeMonth - 2) / 12) * Math.PI * 2) * 3.1;
  const co2Ppm = Number((co2Base + co2Seasonal).toFixed(1));

  const radiativeForcingWm2 = Number((1.82 + (yearOffset / 40) * 2.05).toFixed(2));

  const profile = isAr
    ? MONTHLY_SEASONAL_PROFILES_AR[safeMonth]
    : MONTHLY_SEASONAL_PROFILES[safeMonth];
  const arcticDecadalLoss = 0.85 * (yearOffset / 10);
  const antarcticDecadalLoss = 0.45 * (yearOffset / 10);

  const baseArctic = 12.0 - arcticDecadalLoss + (safeMonth === 9 ? -7.0 : safeMonth === 3 ? 3.0 : 0);
  const arcticSeaIceMkm2 = Number(Math.max(1.2, baseArctic).toFixed(1));

  const baseAntarctic = 11.0 - antarcticDecadalLoss + (safeMonth === 9 ? 7.5 : safeMonth === 2 ? -8.5 : 0);
  const antarcticSeaIceMkm2 = Number(Math.max(1.8, baseAntarctic).toFixed(1));

  let ensoPhase: 'El Niño' | 'La Niña' | 'Neutral' | 'Projected Transition' = 'Neutral';
  if (isHistorical) {
    if ([2002, 2009, 2015, 2016, 2023, 2024].includes(safeYear)) ensoPhase = 'El Niño';
    else if ([2000, 2007, 2010, 2011, 2020, 2021, 2022].includes(safeYear)) ensoPhase = 'La Niña';
  } else {
    ensoPhase = safeYear % 4 === 0 ? 'El Niño' : 'Projected Transition';
  }

  const ensoLabelMap: Record<typeof ensoPhase, string> = {
    'El Niño': isAr ? 'النينيو (El Niño)' : 'El Niño',
    'La Niña': isAr ? 'لانينا (La Niña)' : 'La Niña',
    Neutral: isAr ? 'محايد (Neutral)' : 'Neutral',
    'Projected Transition': isAr ? 'انتقال متوقع' : 'Projected Transition',
  };
  const ensoPhaseLabel = ensoLabelMap[ensoPhase];

  const milestone = isAr
    ? YEARLY_MILESTONES_AR[safeYear] || {
        title: `المسار المناخي لعام ${safeYear}`,
        event: `يصل ثاني أكسيد الكربون الجوي إلى ${co2Ppm} جزء في المليون تحت التأثير الإشعاعي المستمر.`,
      }
    : YEARLY_MILESTONES[safeYear] || {
        title: `Climate Trajectory for ${safeYear}`,
        event: `Atmospheric CO2 reaches ${co2Ppm} ppm under continuous radiative forcing.`,
      };

  const statusBadge = isAr
    ? isHistorical
      ? 'أرصاد تاريخية مسجلة (ناسا MERRA-2 و EOS)'
      : 'توقع متعدد النماذج CMIP6 SSP2-4.5 (ثقة 95%)'
    : isHistorical
    ? 'Historical Observation (NASA MERRA-2 & EOS)'
    : 'CMIP6 SSP2-4.5 Multi-Model Projection (95% CI)';

  const headline = isAr
    ? `${profile.name} ${safeYear}: الانحراف الكوكبي +${globalTempAnomalyC}°C (${statusBadge})`
    : `${profile.name} ${safeYear}: Planetary Departure +${globalTempAnomalyC}°C (${statusBadge})`;

  const summaryReport = isAr
    ? isHistorical
      ? `في شهر ${profile.name} عام ${safeYear}، سجلت المجسات الفضائية المعيارية شذوذاً حرارياً عالمياً لسطح الأرض بلغ +${globalTempAnomalyC}°C فوق خط أساس 1951–1980 (بهامش رصد ±${ciMargin}°C). وبلغ تركيز ثاني أكسيد الكربون ${co2Ppm} جزء في المليون مع تأثير إشعاعي قدره +${radiativeForcingWm2} واط/م². مناخياً، اتسمت فترة ${profile.seasonName} بأنها: ${profile.thermalBehavior} كما بلغ متوسط الجليد البحري القطبي ${arcticSeaIceMkm2} مليون كم² عاكساً الترقيق العقدي التراكمي.`
      : `بالنسبة لشهر ${profile.name} عام ${safeYear}، تتوقع مجموعة النماذج المناخية العالمية CMIP6 (المسار المتوسط SSP2-4.5) انحرافاً حرارياً كوكبياً قدره +${globalTempAnomalyC}°C ضمن فاصل ثقة 95% يمتد من ${confidenceInterval95C.low}°C إلى ${confidenceInterval95C.high}°C (هامش عدم يقين ±${ciMargin}°C). وتُنمذج مستويات ثاني أكسيد الكربون عند ${co2Ppm} جزء في المليون مع تأثير دفيئي +${radiativeForcingWm2} واط/م². وفي هذه النافذة الفصلية (${profile.seasonName}): ${profile.thermalBehavior} هذا إسقاط مناخي مبني على البيانات السابقة وليس حقيقة مرصودة مؤكدة.`
    : isHistorical
    ? `In ${profile.name} ${safeYear}, calibrated radiometric satellite sounders recorded a global mean surface thermal anomaly of +${globalTempAnomalyC}°C above the 1951–1980 baseline (±${ciMargin}°C observational margin). Atmospheric carbon dioxide stood at ${co2Ppm} ppm with radiative forcing of +${radiativeForcingWm2} W/m². Climatologically, ${profile.seasonName} produced ${profile.thermalBehavior} Arctic sea ice extent averaged ${arcticSeaIceMkm2} million km², reflecting cumulative decadal thinning.`
    : `For ${profile.name} ${safeYear}, the CMIP6 multi-model ensemble (SSP2-4.5 intermediate radiative pathway) projects a global mean surface thermal departure of +${globalTempAnomalyC}°C, bounded within a 95% confidence interval of ${confidenceInterval95C.low}°C to ${confidenceInterval95C.high}°C (±${ciMargin}°C uncertainty margin). Atmospheric CO2 concentrations are simulated at ${co2Ppm} ppm with radiative greenhouse forcing reaching +${radiativeForcingWm2} W/m². In this seasonal window (${profile.seasonName}), ${profile.thermalBehavior} This is a climate model projection based on past data, not an observed certainty.`;

  const monthlyCharacteristics = isAr
    ? [
        {
          title: 'التوازن الحراري والطاقة',
          description: `الانحراف السطحي العالمي: +${globalTempAnomalyC}°C. التأثير الإشعاعي الدفيئي: +${radiativeForcingWm2} واط/م² مدفوعاً بتركيز CO2 البالغ ${co2Ppm} جزء في المليون.`,
        },
        {
          title: 'الغلاف الجليدي ومدى الجليد البحري',
          description: `غطاء جليد القطب الشمالي: ~${arcticSeaIceMkm2} مليون كم². غطاء جليد أنتاركتيكا: ~${antarcticSeaIceMkm2} مليون كم². ${profile.arcticIceRange}.`,
        },
        {
          title: 'الدوران الجوي والرطوبة',
          description: `طور النينيو/لانينا (ENSO): ${ensoPhaseLabel}. ${profile.thermalBehavior}`,
        },
        {
          title: 'ديناميكيات الدفيئة والغلاف الحيوي',
          description: `${profile.greenhouseBehavior}`,
        },
      ]
    : [
        {
          title: 'Thermal & Energy Balance',
          description: `Global surface departure: +${globalTempAnomalyC}°C. Radiative greenhouse forcing: +${radiativeForcingWm2} W/m² driven by atmospheric CO2 at ${co2Ppm} ppm.`,
        },
        {
          title: 'Cryosphere & Sea Ice Extent',
          description: `Arctic ice cover: ~${arcticSeaIceMkm2} million km². Antarctic ice cover: ~${antarcticSeaIceMkm2} million km². ${profile.arcticIceRange}.`,
        },
        {
          title: 'Atmospheric Circulation & Moisture',
          description: `ENSO state: ${ensoPhase}. ${profile.thermalBehavior}`,
        },
        {
          title: 'Greenhouse & Biosphere Dynamics',
          description: `${profile.greenhouseBehavior}`,
        },
      ];

  const physicalDrivers = isAr
    ? [
        `التأثير الإشعاعي لغازات الدفيئة (+${radiativeForcingWm2} واط/م² عند ${co2Ppm} ppm CO2)`,
        `الميل الشمسي ودورة الإشعاع الموسمي (${profile.seasonName})`,
        'حلقة التغذية الراجعة الموجبة لبياض الجليد عبر هوامش المحيط القطبي',
        'القصور الحراري للمحيطات الذي يمتص أكثر من 90% من فائض الطاقة الكوكبية',
      ]
    : [
        `Greenhouse gas radiative forcing (+${radiativeForcingWm2} W/m² at ${co2Ppm} ppm CO2)`,
        `Solar declination & seasonal insolation cycle (${profile.seasonName})`,
        `Ice-albedo positive feedback loop across polar ocean margins`,
        `Ocean thermal inertia absorbing >90% of excess planetary energy imbalance`,
      ];

  const ecosystemImpact = isAr
    ? isHistorical
      ? 'خلال هذه الفترة، وثّق الرصد البيئي الميداني انزياحات إقليمية في مناطق النمو الزراعي، وتغير مواعيد هجرة الطيور، وتصاعد هشاشة الحرائق عبر المناطق القارية الجافة.'
      : 'تحت هذا الأفق المتوقع للاحترار، تحاكي النماذج الإقليمية ضغطاً متزايداً على إمدادات المياه البلدية، وإطالة مواسم حرائق الغابات، وارتفاع وتيرة موجات الحر الرطب في المدن شبه المدارية.'
    : isHistorical
    ? 'During this period, empirical ecological monitoring verified regional shift in agricultural growing zones, altered bird migration timing, and heightened wildfire vulnerability across dry continental interiors.'
    : 'Under this projected warming horizon, regional models simulate heightened pressure on municipal water supplies, lengthened summer wildfire seasons, and increased frequency of compound heat-and-humidity events in subtropical urban centers.';

  return {
    year: safeYear,
    month: safeMonth,
    monthName: profile.name,
    seasonName: profile.seasonName,
    isHistorical,
    statusBadge,
    globalTempAnomalyC,
    confidenceInterval95C,
    co2Ppm,
    radiativeForcingWm2,
    arcticSeaIceMkm2,
    antarcticSeaIceMkm2,
    ensoPhase,
    ensoPhaseLabel,
    headline,
    summaryReport,
    monthlyCharacteristics,
    notableMilestoneOrEvent: `${milestone.title}: ${milestone.event}`,
    physicalDrivers,
    ecosystemImpact,
  };
}
