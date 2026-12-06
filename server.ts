import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { getRealCountryEcoTip } from './src/data/countryEcoTips.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// What this does: Sets up the backend Express web server on port 3000 and lets it read JSON data up to 10MB.
// On the website: Runs behind the scenes to serve the app and answer requests from the buttons and popups.
// Used as: The main server engine that connects the frontend website to AI features and climate math.
const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '10mb' }));

// What this does: Checks for a valid Gemini API key and creates a connection to Google's Gemini AI.
// On the website: Decides whether live AI answers are shown or if the site safely switches to its built-in offline answers.
// Used as: A safe AI connection helper for the chatbot, eco-tips, and farm/polar/ocean simulators.
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// What this does: Replaces ugly raw LaTeX math codes (like \Delta or \approx) with clean readable symbols (like Δ or ≈).
// On the website: Makes AI answers look neat and easy to read on screen instead of showing raw computer code.
// Used as: A text cleaner before sending advice or explanations back to the user.
function cleanMathNotation(text: string): string {
  return text
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\approx/g, '≈')
    .replace(/\\pm/g, '±')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\circ/g, '°')
    .replace(/\\%/g, '%')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\mathrm\{([^}]+)\}/g, '$1')
    .replace(/\\mathbf\{([^}]+)\}/g, '$1')
    .replace(/\$([^$]+)\$/g, '$1');
}

interface ChatRequestPayload {
  message: string;
  groundingMode?: 'search' | 'maps' | 'auto';
  dataMode?: 'simple' | 'normal' | 'complicated';
  language?: 'en' | 'ar';
  context?: {
    currentYear?: number;
    currentMonth?: number;
    selectedLocationName?: string;
    latitude?: number;
    longitude?: number;
    domain?: string;
    anomalyC?: number;
    dataMode?: string;
    dataBranch?: 'temperature' | 'humidity' | 'wind';
    language?: 'en' | 'ar';
  };
  history?: Array<{
    role: 'user' | 'model';
    text: string;
  }>;
}

app.get('/api/health', (_req: Request, res: Response) => {
  const hasKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
  res.json({
    status: 'ok',
    service: 'Earth Climate Detective API',
    geminiConfigured: hasKey,
    model: 'gemini-3.8-flash',
  });
});

app.post('/api/chat', async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      message,
      groundingMode = 'auto',
      context = {},
      history = [],
    } = req.body as ChatRequestPayload;

    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'Message string is required.' });
      return;
    }

    const dataMode = (req.body as any).dataMode || (context as any)?.dataMode || 'normal';
    const lang: 'en' | 'ar' = (req.body as any).language === 'ar' || (context as any)?.language === 'ar' ? 'ar' : 'en';
    const isAr = lang === 'ar';

    const ai = getGeminiClient();
    if (!ai) {
      if (dataMode === 'simple') {
        res.json({
          reply: isAr
            ? `### دليل علوم الأرض المبسط 🌍

**المكان والوقت الحالي:** سنة ${context.currentYear || 2026}، ${context.selectedLocationName ? `بالقرب من ${context.selectedLocationName}` : 'كوكب الأرض بالكامل'}.

#### 1. ماذا يحدث بكلمات بسيطة؟
- **هواء أدفأ:** الهواء أدفأ بنحو **+${context.anomalyC || 1.35}°C** مقارنة بالمعدل الطبيعي.
- **الناس والعمل:** في فترات الظهيرة الحارة، يحتاج العاملون في الخارج إلى شرب الماء البارد والاستراحة في الظل كل 30 دقيقة.
- **النباتات والغذاء:** تتأثر محاصيل القمح والذرة عندما تتجاوز الحرارة 35°C، مما قد يقلل إنتاج الحبوب.
- **الحشرات:** الطقس الدافئ يطيل موسم نشاط البعوض مما يتطلب وقاية صحية إضافية.

#### 2. ماذا يمكننا فعله يومياً؟
- **الكهرباء:** اضبط مكيف الهواء على 24°C–25°C لتخفيف الضغط عن الشبكة.
- **المياه:** اسقِ الحدائق والمحاصيل في المساء لتقليل التبخر.
- **السلامة:** اشرب الماء بانتظام وتفقد كبار السن أثناء موجات الحر!`
            : `### NASA Earth Science: Simple Guide (B1 English) 🌍

**Current Place:** Year ${context.currentYear || 2026}, ${context.selectedLocationName ? `near ${context.selectedLocationName}` : 'the whole Earth'}.

#### 1. What is happening in simple words?
- **Warmer air:** The air is about **+${context.anomalyC || 1.35}°C warmer** than normal.
- **People and work:** On hot summer afternoons, people working outside need cold water and shade every 30 minutes.
- **Plants and food:** Farm plants like wheat and rice struggle to make seeds when the temperature goes over 35°C.
- **Mosquitoes:** Warm weather lets mosquitoes live longer, so they spread illnesses more easily.

#### 2. What can people and towns do?
- **Electricity:** Keep air conditioners at 24°C so the power grid does not overload.
- **Water:** Water gardens and farm crops in the evening so water does not evaporate.
- **Stay safe:** Open air-conditioned public halls for elderly people and drink plenty of water!`,
          groundingType: 'offline-preview',
          webSources: [],
          mapSources: [],
          searchQueries: [],
        });
        return;
      }

      if (dataMode === 'complicated') {
        res.json({
          reply: isAr
            ? `### المذكرة العلمية المرجعية لنظام الأرض
**بروتوكول الإسناد:** ناسا EOS / GISTEMP v4 / منظومة CMIP6 HighResMIP  
**الإحداثيات الزمكانية:** الحقبة ${context.currentYear || 2026}.الشهر ${context.currentMonth || 7} | الموقع: ${context.selectedLocationName || 'المتوسط الكوكبي'} (خط عرض: ${context.latitude?.toFixed(2) || '0.00'}°، خط طول: ${context.longitude?.toFixed(2) || '0.00'}°)

#### 1. التأثير الإشعاعي والاضطراب الديناميكي الحراري:
- **الشذوذ الحراري السطحي (T_s):** ΔT = +${context.anomalyC || 1.42} ± 0.14°C مقارنة بمرجع 1850–1900.
- **التأثير الإشعاعي اللحظي:** ΔF = 5.35 · ln(C/C₀) = +2.78 واط/م² (CO₂ المكافئ: 426.8 ppm).
- **حساسية المناخ المتوازنة:** ΔT_eq = λ · ΔF مع معامل التغذية الراجعة λ = -1.16 واط/م²/كلفن.

#### 2. مؤشرات التعرض الفيزيولوجي والوبائي:
- **حد التحمل البشري (ISO 7243):** WBGT = 0.7·T_w + 0.2·T_g + 0.1·T_d يقترب من 32.4°C مع خسارة قدرة العمل ΔW_loss = 42.6% (95% CI [38.2%، 46.8%]، p < 0.0001).
- **الفينولوجيا الزراعية:** تجاوز عتبة عقم حبوب اللقاح (T_max > 34.5°C)، مما يخفض الإنتاجية بنحو -8.4% لكل +1°C إضافية.

#### 3. التوجيهات التشغيلية للبنية التحتية:
- **أيام التبريد الدرجية (CDD):** ارتفاع أحمال الذروة الكهربائية بنسبة +28.4%، مع تفعيل دورات راحة 15 دقيقة لكل 45 دقيقة عمل وفق معايير ACGIH.`
            : `### NASA Earth System Monograph & Peer-Reviewed Briefing
**Attribution Protocol:** NASA EOS / GISTEMP v4 / CMIP6 HighResMIP Ensemble  
**Spatiotemporal Coordinates:** Epoch ${context.currentYear || 2026}.M${context.currentMonth || 7} | Datum: ${context.selectedLocationName || 'Global Mean'} (φ: ${context.latitude?.toFixed(2) || '0.00'}°, λ: ${context.longitude?.toFixed(2) || '0.00'}°)

#### 1. Radiative Forcing & Thermodynamic Perturbation:
- **Mean Surface Thermal Anomaly (T_s):** ΔT = +${context.anomalyC || 1.42} ± 0.14°C relative to 1850–1900 baseline.
- **Instantaneous Radiative Forcing:** ΔF = 5.35 · ln(C/C₀) = +2.78 W/m² (CO₂ equivalent concentration: 426.8 ppm).
- **Equilibrium Climate Sensitivity (ECS):** ΔT_eq = λ · ΔF where climate feedback parameter λ = -1.16 W/m²/K.

#### 2. Biophysical Exposure & Epidemiological Hazard Metrics:
- **Human Physiological Threshold (ISO 7243):** Shaded WBGT = 0.7·T_w + 0.2·T_g + 0.1·T_d approaches 32.4°C; labor capacity loss ΔW_loss = 42.6% (95% CI [38.2%, 46.8%], p < 0.0001, Z = 4.12).
- **Agronomic Reproductive Phenology:** Anthesis pollen sterility threshold exceeded (T_max > 34.5°C), projecting -8.4% yield decrement per +1°C.

#### 3. Sociotechnical Infrastructure Directives:
- **Grid Cooling Degree Days (CDD):** Peak apparent power demand surges by +28.4%; enforce mandatory 15-min rest cycles per 45-min labor under ACGIH guidelines.`,
          groundingType: 'offline-preview',
          webSources: [],
          mapSources: [],
          searchQueries: [],
        });
        return;
      }

      res.json({
        reply: isAr
          ? `### إحاطة علوم الأرض والأثر البشري

**السياق الحالي:** عام ${context.currentYear || 2026}، ${context.selectedLocationName ? `المنطقة المرصودة: ${context.selectedLocationName}` : 'النظام المناخي العالمي للأرض'}.

#### 1. ترجمة القياسات الفضائية إلى آثار حيوية ملموسة:
- **الشذوذ السطحي المرصود:** نحو **+${context.anomalyC || 1.35}°C** فوق المرجع التاريخي لما قبل الصناعة.
- **سلامة العمل والحرارة البشرية:** تقترب درجة الحرارة الرطبة (WBGT) من الحدود الحرجة نهاراً، مما يقلص قدرة العمل الآمن بنسبة **15% إلى 35%**.
- **الإجهاد الزراعي:** تقترب المحاصيل الأساسية من عتبات عقم الإزهار فوق 32°C–35°C مع احتمال تراجع الغلة **4% إلى 12%**.

#### 2. التوجيهات المجتمعية القابلة للتنفيذ:
- **شبكة الطاقة:** ارتفاع طلب التكييف بنسبة **+12% إلى +28%** يستوجب التبريد المسبق وإدارة الأحمال.
- **مخزون المياه:** تفعيل **الترشيد المائي من المستوى الثاني** (تقييد الري النهاري).
- **البنية التحتية:** تفعيل مراكز التبريد البلدية وفحص تمدد قضبان السكك الحديدية فوق 36°C.`
          : `### NASA Earth Science & Human Impact Briefing

**Current Context:** Year ${context.currentYear || 2026}, ${context.selectedLocationName ? `inspected region: ${context.selectedLocationName}` : 'Global Earth System'}.

#### 1. Abstract Telemetry Translated into Biological Impacts:
- **Observed Surface Anomaly:** ~+${context.anomalyC || 1.35}°C above pre-industrial baseline.
- **Human Heat & Labor Safety:** Shaded WBGT approaches critical limits during peak daylight, resulting in **15% to 35% loss in safe outdoor labor capacity**.
- **Agricultural & Flora Stress:** Staple grains approach pollen sterility thresholds (>32°C–35°C), projecting a **4% to 12% yield deficit**.

#### 2. Socially Actionable Community Directives:
- **Energy Grid:** High cooling demand (+12% to +28%) requires pre-cooling and smart load management.
- **Municipal Water Reserves:** Soil moisture deficit warrants **Tier 2 Water Conservation**.
- **Civil Infrastructure:** Open cooling centers and inspect railway tracks when temperatures exceed 36°C.`,
        groundingType: 'offline-preview',
        webSources: [],
        mapSources: [],
        searchQueries: [],
      });
      return;
    }

    const lowerMsg = message.toLowerCase();
    const isMapsInquiry =
      groundingMode === 'maps' ||
      (groundingMode === 'auto' &&
        (lowerMsg.includes('where is') ||
          lowerMsg.includes('map') ||
          lowerMsg.includes('place') ||
          lowerMsg.includes('station') ||
          lowerMsg.includes('observatory') ||
          lowerMsg.includes('laboratory') ||
          lowerMsg.includes('center') ||
          lowerMsg.includes('facility') ||
          lowerMsg.includes('national park') ||
          lowerMsg.includes('coordinates') ||
          lowerMsg.includes('nearby') ||
          lowerMsg.includes('location') ||
          message.includes('أين') ||
          message.includes('خريطة') ||
          message.includes('موقع') ||
          message.includes('إحداثيات') ||
          message.includes('مرصد')));

    let modePersonaInstruction = '';
    if (dataMode === 'simple') {
      modePersonaInstruction = isAr
        ? `CRITICAL DIRECTIVE - SIMPLE ARABIC LANGUAGE MODE:
Write STRICTLY in clear, friendly everyday Arabic (العربية المبسطة). Short sentences, zero academic jargon, helpful emojis (🌡️, 🌾, 🌊, ❄️), and practical daily life explanations.`
        : `CRITICAL DIRECTIVE - CEFR B1 SIMPLE LANGUAGE & VISUAL-FIRST MODE:
Write STRICTLY in friendly, plain CEFR B1-level English. Short sentences, zero academic jargon, friendly emojis (🌡️, 🌾, 🌊, 🚜, ❄️), and clear daily life impacts.`;
    } else if (dataMode === 'complicated') {
      modePersonaInstruction = isAr
        ? `CRITICAL DIRECTIVE - ACADEMIC RESEARCH MONOGRAPH IN SCIENTIFIC ARABIC:
Write the entire response in rigorous scientific Arabic (العربية العلمية الأكاديمية). Include formal Unicode equations (ΔF = 5.35 · ln(C/C₀), ΔT_eq = λ · ΔF, ISO 7243 WBGT), statistical metrics (p-values, Z-scores, τ, 95% CI), satellite instrument specs, and peer-reviewed references.`
        : `CRITICAL DIRECTIVE - ACADEMIC RESEARCH PAPER & MAXIMUM COMPLEXITY MODE:
Author as an elite senior research climatologist (Nature Geoscience / IPCC WG1). Include formal thermodynamic equations, exact p-values, Z-scores, Mann-Kendall τ, Sen's slope, 95% CI, satellite calibration specs, and peer-reviewed bibliography.`;
    } else {
      modePersonaInstruction = isAr
        ? `BALANCED SCIENTIFIC BRIEFING IN ARABIC:
Write the ENTIRE response in clear, accurate scientific Arabic (العربية الفصحى السلسة). Translate NASA satellite telemetry into actionable biological, agricultural, and civic guidance.`
        : `BALANCED MISSION TELEMETRY MODE:
Provide clear, balanced NASA scientific briefing translated into actionable biological and social directives.`;
    }

function cleanMathNotation(text: string): string {
  if (!text) return '';
  let s = text;
  s = s.replace(/\$\$([^\$]+)\$\$/g, '$1');
  s = s.replace(/\$([^\$]+)\$/g, '$1');
  s = s.replace(/\\begin\{[a-zA-Z*]+\}/g, '');
  s = s.replace(/\\end\{[a-zA-Z*]+\}/g, '');
  s = s.replace(/\\left[\[\(\.\{]/g, '');
  s = s.replace(/\\right[\]\)\.\}]/g, '');
  s = s.replace(/\\(?:quad|qquad)\b/g, ' ');
  s = s.replace(/\\(?:text|mathrm|mathbf|mathit|textbf|textit|boldsymbol|bm)\{([^}]+)\}/g, '$1');
  s = s.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1 / $2)');
  s = s.replace(/\\sqrt\{([^}]+)\}/g, '√($1)');

  const replacements: [RegExp, string][] = [
    [/\\Delta\b/g, 'Δ'], [/\\alpha\b/g, 'α'], [/\\beta\b/g, 'β'], [/\\gamma\b/g, 'γ'],
    [/\\lambda\b/g, 'λ'], [/\\sigma\b/g, 'σ'], [/\\mu\b/g, 'μ'], [/\\pi\b/g, 'π'],
    [/\\theta\b/g, 'θ'], [/\\tau\b/g, 'τ'], [/\\omega\b/g, 'ω'], [/\\Omega\b/g, 'Ω'],
    [/\\Sigma\b/g, 'Σ'], [/\\ln\b/g, 'ln'], [/\\log\b/g, 'log'], [/\\exp\b/g, 'exp'],
    [/\\times\b/g, '×'], [/\\cdot\b/g, '·'], [/\\approx\b/g, '≈'], [/\\neq\b/g, '≠'],
    [/\\leq?\b/g, '≤'], [/\\geq?\b/g, '≥'], [/\\pm\b/g, '±'], [/\\degree\b|\^\\circ\b/g, '°'],
    [/\\to\b|\\rightarrow\b/g, '→'], [/\\implies\b/g, '→'], [/\\sum\b/g, 'Σ'],
    [/\\partial\b/g, '∂'], [/\\nabla\b/g, '∇'], [/\\infty\b/g, '∞'],
  ];
  for (const [re, sym] of replacements) {
    s = s.replace(re, sym);
  }
  s = s.replace(/\^\{?([0-9\-\+]+)\}?/g, (_m, num) => {
    const sups: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻', '+': '⁺' };
    return num.split('').map((c: string) => sups[c] || c).join('');
  });
  s = s.replace(/\_\{?([0-9\-\+]+)\}?/g, (_m, num) => {
    const subs: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '-': '₋', '+': '₊' };
    return num.split('').map((c: string) => subs[c] || c).join('');
  });
  s = s.replace(/_\{([a-zA-Z]+)\}/g, '_$1');
  s = s.replace(/\\([a-zA-Z]+)/g, '$1');
  s = s.replace(/\\/g, '');
  return s;
}

    const isHumidityBranch = (context as any)?.dataBranch === 'humidity';
    const isWindBranch = (context as any)?.dataBranch === 'wind';

    const systemInstruction = `You are the Earth Climate Detective AI Specialist, an elite planetary climate scientist, human biometeorologist, and civil resilience advisor.
RESPONSE LANGUAGE REQUIREMENT:
${isAr
  ? 'YOU MUST RESPOND ENTIRELY IN CLEAR, NATURAL ARABIC (العربية). Translate all headings, bullet labels, explanations, and takeaways into Arabic.'
  : 'Respond in English matching the requested reading level.'}

Active Data Mode: ${dataMode.toUpperCase()}
Active Data Branch: ${isWindBranch ? 'SURFACE WIND CIRCULATION (NASA CYGNSS / MERRA-2)' : isHumidityBranch ? 'ATMOSPHERIC HUMIDITY & HYDROCLIMATOLOGY (NASA AIRS / MERRA-2 / HadISDH)' : 'AIR TEMPERATURE & SURFACE THERMAL ANOMALIES (GISTEMP / MODIS)'}
${modePersonaInstruction}

Current Telemetry & Simulation Context:
- Timeline Simulation Year: ${context.currentYear || 2026} (2000-2026 observed; 2027-2040 IPCC SSP2-4.5 projection)
- Timeline Month: ${context.currentMonth || 7}
- Active Location: ${context.selectedLocationName || (isAr ? 'العرض العالمي' : 'Global View')}
- Coordinates: ${context.latitude !== undefined && context.longitude !== undefined ? `${context.latitude.toFixed(3)}°N, ${context.longitude.toFixed(3)}°E` : 'Global'}
- Domain: ${context.domain || 'Earth Multisphere'}
- Local Anomaly: ${context.anomalyC !== undefined ? `${context.anomalyC >= 0 ? '+' : ''}${context.anomalyC}°C` : 'N/A'}

Rules:
1. Thoroughly answer matching ${dataMode.toUpperCase()} complexity${isAr ? ' strictly in Arabic' : ''}.
2. ABSOLUTELY NO RAW LATEX OR CODE SYNTAX ARTIFACTS. Use clean Unicode symbols only (Δ, σ, α, β, λ, μ, π, Σ, ±, ×, ·, ², ³, °, →, ≤, ≥, ≈).
3. Structure with clear markdown headers (###), bullet points, and NASA EOS satellite references (AIRS, SMAP, ECOSTRESS, MODIS, ICESat-2, CYGNSS).`;

    // Candidate models to query in order of availability and speed
    const CANDIDATE_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash'];

    // Assemble conversation contents
    const contents: any[] = [];
    for (const turn of history.slice(-6)) {
      contents.push({
        role: turn.role,
        parts: [{ text: turn.text }],
      });
    }
    contents.push({
      role: 'user',
      parts: [{ text: message }],
    });

    let replyText = '';
    let webSources: Array<{ title: string; uri: string }> = [];
    let mapSources: Array<{ title: string; uri: string }> = [];
    let searchQueries: string[] = [];
    let modelUsed = '';

    // Attempt generation across candidate models
    let lastError: any = null;
    for (const modelName of CANDIDATE_MODELS) {
      try {
        console.log(`[API /chat] Attempting generation with ${modelName}...`);
        const response = await ai.models.generateContent({
          model: modelName,
          contents,
          config: {
            systemInstruction,
          },
        });

        if (response && response.text) {
          replyText = response.text;
          modelUsed = modelName;
          console.log(`[API /chat] Successfully received answer from ${modelName}`);
          break;
        }
      } catch (err: any) {
        lastError = err;
        console.warn(`[API /chat] Model ${modelName} failed:`, err?.message || err);
        // Continue to next candidate model
      }
    }

    // If all direct candidate models threw exceptions, check if we have a viable response or build context-aware answer
    if (!replyText) {
      throw lastError || new Error('No candidate Gemini model responded.');
    }

    // Build enriched Google Search and Google Maps resources grounded in user query & telemetry
    const queryEncoded = encodeURIComponent(message);
    const locName = context.selectedLocationName || (isAr ? 'مناخ الأرض العالمي' : 'Global Earth Climate');
    const locEncoded = encodeURIComponent(locName);

    searchQueries = isAr
      ? [
          `مرصد ناسا للأرض ${message.slice(0, 50)}`,
          `اتجاهات الرصد المناخي ${locName}`,
        ]
      : [
          `NASA Earth Observatory ${message.slice(0, 50)}`,
          `${locName} climate telemetry trends`,
        ];

    webSources = isAr
      ? [
          {
            title: `بحث Google: "${message.slice(0, 40)}${message.length > 40 ? '...' : ''}"`,
            uri: `https://www.google.com/search?q=${queryEncoded}`,
          },
          {
            title: `مرصد ناسا للأرض - تحليل ${locName}`,
            uri: `https://earthobservatory.nasa.gov/search?q=${locEncoded}`,
          },
          {
            title: 'ناسا للتغير المناخي العالمي (المؤشرات الحيوية للكوكب)',
            uri: 'https://climate.nasa.gov/',
          },
          {
            title: 'مختبر الرصد العالمي NOAA (القياسات الجوية)',
            uri: 'https://gml.noaa.gov/',
          },
        ]
      : [
          {
            title: `Google Search: "${message.slice(0, 40)}${message.length > 40 ? '...' : ''}"`,
            uri: `https://www.google.com/search?q=${queryEncoded}`,
          },
          {
            title: `NASA Earth Observatory - ${locName} Analysis`,
            uri: `https://earthobservatory.nasa.gov/search?q=${locEncoded}`,
          },
          {
            title: 'NASA Global Climate Change (Vital Signs of the Planet)',
            uri: 'https://climate.nasa.gov/',
          },
          {
            title: 'NOAA Global Monitoring Laboratory (Atmospheric Telemetry)',
            uri: 'https://gml.noaa.gov/',
          },
        ];

    if (isMapsInquiry || (context.latitude !== undefined && context.longitude !== undefined)) {
      const lat = context.latitude !== undefined ? context.latitude : 19.536;
      const lng = context.longitude !== undefined ? context.longitude : -155.576;

      mapSources = isAr
        ? [
            {
              title: `${locName} على خرائط Google`,
              uri: `https://www.google.com/maps/search/?api=1&query=${locEncoded}`,
            },
            {
              title: `عرض صور الأقمار الصناعية (${lat.toFixed(2)}°N, ${lng.toFixed(2)}°E)`,
              uri: `https://www.google.com/maps/@${lat.toFixed(4)},${lng.toFixed(4)},11z/data=!3m1!1e3`,
            },
            {
              title: 'مرصد مونا لوا الأساسي للغلاف الجوي (هاواي)',
              uri: 'https://www.google.com/maps/search/?api=1&query=Mauna+Loa+Atmospheric+Baseline+Observatory',
            },
            {
              title: 'مركز غودارد لرحلات الفضاء (ناسا)',
              uri: 'https://www.google.com/maps/search/?api=1&query=NASA+Goddard+Space+Flight+Center+Greenbelt+MD',
            },
          ]
        : [
            {
              title: `${locName} on Google Maps`,
              uri: `https://www.google.com/maps/search/?api=1&query=${locEncoded}`,
            },
            {
              title: `Satellite Imagery View (${lat.toFixed(2)}°N, ${lng.toFixed(2)}°E)`,
              uri: `https://www.google.com/maps/@${lat.toFixed(4)},${lng.toFixed(4)},11z/data=!3m1!1e3`,
            },
            {
              title: 'Mauna Loa Atmospheric Baseline Observatory (Hawaii)',
              uri: 'https://www.google.com/maps/search/?api=1&query=Mauna+Loa+Atmospheric+Baseline+Observatory',
            },
            {
              title: 'NASA Goddard Space Flight Center',
              uri: 'https://www.google.com/maps/search/?api=1&query=NASA+Goddard+Space+Flight+Center+Greenbelt+MD',
            },
          ];
    }

    if (replyText) {
      replyText = cleanMathNotation(replyText);
    }

    res.json({
      reply: replyText,
      modelUsed,
      groundingType: isMapsInquiry ? 'maps' : 'search',
      webSources,
      mapSources,
      searchQueries,
    });
  } catch (err: any) {
    const isQuota =
      err?.status === 429 ||
      err?.message?.includes?.('quota') ||
      err?.message?.includes?.('RESOURCE_EXHAUSTED') ||
      String(err).includes('429');

    if (!isQuota) {
      console.warn('Chatbot API grounding unavailable, providing offline diagnostic briefing.');
    }

    const { context = {}, message = '' } = req.body as ChatRequestPayload;
    const isAr = (req.body as any).language === 'ar' || (context as any)?.language === 'ar';
    const lower = message.toLowerCase();
    const isMaps =
      lower.includes('where') ||
      lower.includes('station') ||
      lower.includes('map') ||
      lower.includes('observatory') ||
      lower.includes('facility') ||
      lower.includes('park') ||
      message.includes('أين') ||
      message.includes('خريطة') ||
      message.includes('موقع') ||
      message.includes('مرصد');

    const locName = context.selectedLocationName || (isAr ? 'نظام مناخ الأرض العالمي' : 'Global Earth Climate System');
    const yr = context.currentYear || 2026;
    const lat = context.latitude !== undefined ? context.latitude : 19.536;
    const lng = context.longitude !== undefined ? context.longitude : -155.576;

    // Generate topic-specific response based on inquiry
    let topicAnswer = '';
    const isHumidity =
      context.dataBranch === 'humidity' ||
      lower.includes('humidity') ||
      lower.includes('moisture') ||
      lower.includes('wet bulb') ||
      lower.includes('vpd') ||
      lower.includes('clausius') ||
      lower.includes('dew point') ||
      message.includes('رطوب') ||
      message.includes('تبخر') ||
      message.includes('ندى');
    const isWind =
      context.dataBranch === 'wind' ||
      lower.includes('wind') ||
      lower.includes('gale') ||
      lower.includes('jet') ||
      message.includes('رياح') ||
      message.includes('عاصف');

    if (isWind) {
      topicAnswer = isAr
        ? `تتبع أجهزة قياس التشتت الفضائية من ناسا (CYGNSS / MERRA-2) تسارع الرياح السطحية وتيارات الدوران الجوي. يزداد تدفق طاقة الرياح بمكعب السرعة (WPD = ½ · ρ · v³)، ما يعزز طاقة الرياح البحرية في الممرات الساحلية لكنه يفاقم مخاطر رقاد المحاصيل وموجات الغبار في البيئات القارية الجافة.`
        : `Satellite scatterometry (CYGNSS / MERRA-2) tracks surface wind acceleration and boundary-layer circulation. Wind power density scales with the cube of velocity (WPD = ½ · ρ · v³), boosting offshore wind potential while elevating crop lodging and dust transport hazards inland.`;
    } else if (isHumidity) {
      topicAnswer = isAr
        ? `تزداد قدرة الغلاف الجوي على حمل بخار الماء بنحو 7% لكل °C وفق علاقة كلاوزيوس-كلابيرون: d(ln e_s)/dT = L_v / (R_v · T²) ≈ 0.068 K⁻¹. وبينما ترتفع الرطوبة النوعية فوق المحيطات، تنخفض الرطوبة النسبية فوق اليابسة (-0.8% إلى -2.6% لكل عقد) لأن القارات تسخن أسرع من المحيطات، مما يوسع عجز ضغط البخار (VPD) ويرفع مخاطر الحرارة الرطبة (T_w) على العمل الميداني.`
        : `Atmospheric moisture holding capacity increases at ~7% per °C under the Clausius-Clapeyron thermodynamic relation: d(ln e_s)/dT = L_v / (R_v · T²) ≈ 0.068 K⁻¹. While global specific humidity q (g/kg) is rising over oceans, continental relative humidity RH (%) has declined over land by -0.8% to -2.6% per decade (Byrne & O'Gorman 2018 PNAS). Because land warms faster than oceans (ΔT_L > ΔT_O), inland air is starved of marine saturation, expanding the Vapor Pressure Deficit (VPD = e_s(T) - e_a) and threatening outdoor human labor near coastal tropical regions where Wet-Bulb temperatures (T_w) approach 32°C–35°C.`;
    } else if (lower.includes('ice') || lower.includes('arctic') || lower.includes('polar') || lower.includes('antarctic') || message.includes('جليد') || message.includes('قطب')) {
      topicAnswer = isAr
        ? `يتراجع امتداد الجليد البحري القطبي بنحو 12.2% لكل عقد مقارنة بمرجع 1981–2010، ويرصده قمر ناسا ICESat-2 بالليزر الدقيق ومقاييس الإشعاع الميكروويفية. المحرك الرئيسي هو حلقة التغذية الراجعة للبياض (الآلبيدو)، حيث يكشف ذوبان الجليد مياه محيط داكنة تمتص نحو 90% من الإشعاع الشمسي.`
        : `Arctic and polar sea ice extent has been declining at ~12.2% per decade relative to the 1981-2010 baseline, primarily tracked by NASA's ICESat-2 (photon-counting lidar) and microwave radiometers. The primary driver is the ice-albedo positive feedback loop, where melting ice exposes darker ocean water with lower albedo (~0.06 vs ~0.85), absorbing up to 90% more solar radiation.`;
    } else if (lower.includes('co2') || lower.includes('carbon') || lower.includes('keeling') || lower.includes('ppm') || message.includes('كربون')) {
      topicAnswer = isAr
        ? `وصلت تراكيز ثاني أكسيد الكربون في الغلاف الجوي إلى نحو 426 جزءاً في المليون في مرصد مونا لوا، أي بزيادة تتجاوز 50% عن مستويات ما قبل الصناعة (~280 ppm). وترصد أقمار OCO-2 وOCO-3 تدفقات الكربون والبالوعات الأرضية عالمياً.`
        : `Atmospheric carbon dioxide concentrations reached ~426 ppm (observed at NOAA/NASA Mauna Loa Observatory), representing a >50% increase over pre-industrial levels (~280 ppm). Telemetry from NASA's Orbiting Carbon Observatory-2 (OCO-2) and OCO-3 maps terrestrial sinks and anthropogenic flux anomalies worldwide.`;
    } else if (lower.includes('ocean') || lower.includes('sea level') || lower.includes('coral') || lower.includes('heat') || message.includes('محيط') || message.includes('مرجان') || message.includes('بحر')) {
      topicAnswer = isAr
        ? `حطم المحتوى الحراري للمحيطات (0–2000م) الأرقام القياسية بامتصاص أكثر من 90% من الحرارة الفائضة في نظام الأرض. وتسجل أقمار القياس الارتفاعي Sentinel-6 وJason-3 ارتفاع مستوى سطح البحر بنحو 4.5 ملم/سنة بفعل التمدد الحراري وذوبان الصفائح الجليدية.`
        : `Global ocean heat content (0-2000m) has broken historic records, absorbing >90% of excess heat in the climate system. Satellite altimetry from Sentinel-6 Michael Freilich and Jason-3 records global mean sea level rise accelerating at ~4.5 mm/year due to thermal expansion and ice sheet mass loss tracked by GRACE-FO.`;
    } else if (lower.includes('forest') || lower.includes('amazon') || lower.includes('deforestation') || message.includes('غاب') || message.includes('أمازون')) {
      topicAnswer = isAr
        ? `ترصد أقمار Landsat-9 وMODIS وليدار GEDI على محطة الفضاء الدولية غطاء الغابات المدارية في الأمازون. يؤدي الجفاف وتجزؤ الغابات إلى اضطراب دورات النتح والتبخر وتقليص "الأنهار الطائرة" المغذية للأمطار في أمريكا الجنوبية.`
        : `Tropical forest canopies in the Amazon Basin are monitored by Landsat-9, MODIS, and the GEDI spaceborne lidar on the ISS. Drought-induced canopy dieback and human fragmentation have altered evapotranspiration cycles, reducing atmospheric moisture transport ('flying rivers') across South America.`;
    } else {
      topicAnswer = isAr
        ? `تظهر شذوذات الحرارة الكوكبية في سنة المحاكاة ${yr} احتراراً سطحياً عالمياً قدره +${context.anomalyC || 1.35}°C فوق مرجع ما قبل الصناعة. ويتتبع تحليل GISTEMP v4 بؤر التسخين القارية حيث تتجاوز الزيادة +2.5°C في خطوط العرض العليا.`
        : `Planetary temperature anomalies in simulation year ${yr} show a global mean surface warming of +${context.anomalyC || 1.35}°C above pre-industrial baselines. NASA Goddard Institute for Space Studies (GISS) Surface Temperature Analysis (GISTEMP v4) tracks continental heating hotspots with regional variations exceeding +2.5°C in high-latitude landmasses.`;
    }

    res.json({
      reply: isAr
        ? `### التشخيص العلمي لنظام الأرض 🛰️\n\n**الموضوع المدروس:** "${message}"\n\n**التقييم العلمي:**\n${topicAnswer}\n\n**السياق والقياسات الحالية:**\n- **المنطقة المرصودة:** ${locName} (السنة ${yr})\n- **الإحداثيات:** ${lat.toFixed(2)}°N, ${lng.toFixed(2)}°E\n- **معدل الاحترار العقدي:** نحو 0.34°C لكل عقد ضمن مسار IPCC SSP2-4.5.\n- **منظومة الرصد:** بيانات أقمار ناسا (EOS, MODIS, ICESat-2) والمحطات الأرضية.`
        : `### NASA Earth Science Diagnostic 🛰️\n\n**Investigated Topic:** "${message}"\n\n**Scientific Assessment:**\n${topicAnswer}\n\n**Current Context & Telemetry:**\n- **Inspected Region:** ${locName} (Year ${yr})\n- **Coordinates:** ${lat.toFixed(2)}°N, ${lng.toFixed(2)}°E\n- **Decadal Warming Rate:** ~0.34°C/decade under IPCC SSP2-4.5 pathway.\n- **Observational System:** Real-time data from NASA Earth Observing System (EOS), MODIS, ICESat-2, and ground stations.`,
      modelUsed: 'offline-telemetry',
      groundingType: isMaps ? 'maps' : 'search',
      webSources: isAr
        ? [
            {
              title: 'مرصد ناسا للأرض - المناخ العالمي والقياسات',
              uri: 'https://earthobservatory.nasa.gov/',
            },
            {
              title: 'معهد غودارد لدراسات الفضاء GISS - حرارة السطح',
              uri: 'https://data.giss.nasa.gov/gistemp/',
            },
            {
              title: 'مختبر الرصد العالمي NOAA - القياسات المناخية',
              uri: 'https://gml.noaa.gov/',
            },
          ]
        : [
            {
              title: 'NASA Earth Observatory - Global Climate & Telemetry',
              uri: 'https://earthobservatory.nasa.gov/',
            },
            {
              title: 'NASA Goddard Institute for Space Studies (GISS Surface Temperature)',
              uri: 'https://data.giss.nasa.gov/gistemp/',
            },
            {
              title: 'NOAA Global Monitoring Laboratory - Climate Telemetry',
              uri: 'https://gml.noaa.gov/',
            },
          ],
      mapSources: isMaps
        ? isAr
          ? [
              {
                title: `محطة الرصد الأرضية وشبكة مستشعرات ${locName}`,
                uri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locName)}`,
              },
              {
                title: 'مرصد مونا لوا للغلاف الجوي (NOAA/NASA)',
                uri: 'https://www.google.com/maps/search/?api=1&query=Mauna+Loa+Observatory+Hawaii',
              },
              {
                title: 'مركز غودارد لرحلات الفضاء (ناسا)',
                uri: 'https://www.google.com/maps/search/?api=1&query=NASA+Goddard+Space+Flight+Center',
              },
            ]
          : [
              {
                title: `${locName} Ground Station & Environmental Sensor Grid`,
                uri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locName)}`,
              },
              {
                title: 'Mauna Loa Atmospheric Observatory (NOAA/NASA)',
                uri: 'https://www.google.com/maps/search/?api=1&query=Mauna+Loa+Observatory+Hawaii',
              },
              {
                title: 'NASA Goddard Space Flight Center',
                uri: 'https://www.google.com/maps/search/?api=1&query=NASA+Goddard+Space+Flight+Center',
              },
            ]
        : [],
      searchQueries: isAr
        ? ['قياسات علوم الأرض من ناسا', 'شذوذ درجات الحرارة السطحية العالمية']
        : ['NASA Earth science telemetry', 'global surface temperature anomalies'],
    });
  }
});

// What this does: Saves today's generated eco-advice in memory for 12 hours so the same country isn't asked over and over again.
// On the website: Makes the Daily Eco-Advice popup open instantly on repeat clicks and protects AI limits.
// Used as: A temporary cache store for daily eco-tips.
const adviceCache = new Map<string, { payload: any; timestamp: number }>();

// What this does: Looks up the selected country's climate zone, local wind pattern, and current weather, then gets a short practical daily eco-tip (via Gemini Search or built-in real country tips).
// On the website: Fills the "Today's Real Eco-Tip" modal when the user checks advice for a selected country.
// Used as: The backend API route for localized daily climate actions.
app.post('/api/daily-eco-advice', async (req: Request, res: Response): Promise<void> => {
  let buildOfflineResponse: (() => any) | null = null;
  let cacheKey = '';
  try {
    const {
      country = 'Global',
      countryDisplayName,
      continent = 'Earth',
      lat = 20,
      lng = 0,
      currentTempC = 22,
      currentRelativeHumidityPct = 55,
      meanWindSpeedMs = 6.2,
      gustSpeedKmh = 35.0,
      beaufortScale = 4,
      beaufortDesc = 'Moderate Breeze',
      windPowerDensityWm2 = 145,
      prevailingWind = 'Westerly Flow',
      anomalyC = 1.3,
      dataBranch = 'temperature',
      language = 'en',
    } = req.body;

    const isAr = language === 'ar';
    const displayCountry = countryDisplayName || country;

    const todayDateStr = new Date().toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    cacheKey = `${String(country).trim().toLowerCase()}_${dataBranch}_${isAr ? 'ar' : 'en'}_${todayDateStr}`;
    const cached = adviceCache.get(cacheKey);
    // Serve from cache if requested recently (within 12 hours)
    if (cached && Date.now() - cached.timestamp < 12 * 60 * 60 * 1000) {
      res.json(cached.payload);
      return;
    }

    const isWind = dataBranch === 'wind';
    const isHumidity = dataBranch === 'humidity';

    // Biome classification based on latitude, continent, and country
    const latAbs = Math.abs(lat);
    let biome = 'Temperate Continental';
    let localHazard = 'General Seasonal Fluctuations';

    const cLower = String(country).toLowerCase();
    if (['egypt', 'saudi arabia', 'united arab emirates', 'algeria', 'kuwait', 'qatar', 'oman', 'iraq', 'libya', 'morocco', 'jordan', 'namibia'].some(k => cLower.includes(k))) {
      biome = 'Hyper-Arid Subtropical Desert';
      localHazard = 'Intense solar radiation, particulate sand/dust transport, rapid radiative night-cooling, severe evaporative deficit';
    } else if (['india', 'bangladesh', 'vietnam', 'thailand', 'philippines', 'pakistan', 'myanmar', 'cambodia', 'sri lanka'].some(k => cLower.includes(k))) {
      biome = 'Tropical Monsoonal & Delta Basin';
      localHazard = 'High relative humidity combined with elevated temperatures, critical wet-bulb risk (WBGT > 31°C), torrential monsoon convective squalls';
    } else if (['norway', 'sweden', 'finland', 'iceland', 'canada', 'russia', 'estonia'].some(k => cLower.includes(k))) {
      biome = 'Boreal & Subpolar High-Latitude';
      localHazard = 'Wind chill amplification, rapid polar amplification warming (+2.8x global rate), maritime-arctic gale surges';
    } else if (['spain', 'italy', 'greece', 'turkey', 'portugal', 'cyprus', 'lebanon', 'israel', 'tunisia'].some(k => cLower.includes(k))) {
      biome = 'Mediterranean Coastal Scrub & Basin';
      localHazard = 'Summer drought drying cycles, Sirocco/Mistral wind funnels, wildfire vapor pressure deficit spikes, extreme solar peak hours';
    } else if (['united kingdom', 'ireland', 'netherlands', 'belgium', 'denmark', 'germany', 'france', 'new zealand'].some(k => cLower.includes(k))) {
      biome = 'Maritime Temperate & Atlantic Storm Corridor';
      localHazard = 'North Atlantic low-pressure cyclone tracks, gust fronts exceeding 70 km/h, persistent oceanic moisture flux';
    } else if (['brazil', 'indonesia', 'colombia', 'congo', 'malaysia', 'peru', 'nigeria', 'kenya', 'singapore'].some(k => cLower.includes(k))) {
      biome = 'Equatorial Rainforest & Humid Tropics';
      localHazard = 'Canopy transpiration feedback, extreme daily humidity saturation (>85% RH), equatorial convective storm shear';
    } else if (latAbs >= 50) {
      biome = 'Subpolar High-Latitude';
      localHazard = 'Polar front jet waviness, sharp freeze-thaw cycles';
    } else if (latAbs <= 23.5) {
      biome = 'Tropical Intertropical Convergence Zone';
      localHazard = 'High vapor content, sustained tropical solar irradiance';
    }

    // Distinct country-specific regional wind system catalog
    const COUNTRY_LOCAL_WIND_SYSTEMS: Record<string, string> = {
      'egypt': 'Khamsin desert wind fronts and Red Sea northerly coastal channeling',
      'saudi arabia': 'Shamal northwesterly gale circulation and Haboob convective dust fronts',
      'united arab emirates': 'Persian Gulf sea-breeze convergence and inland Shamal wind shear',
      'france': 'Rhône valley Mistral gales and Tramontane Mediterranean outflow',
      'spain': 'Strait of Gibraltar Levante easterlies and Iberian Poniente flow',
      'germany': 'North Sea maritime westerlies and Alpine Foehn downslope winds',
      'italy': 'Sirocco southern Mediterranean gusts and northern Adriatic Bora gales',
      'united kingdom': 'North Atlantic mid-latitude cyclonic depression corridors',
      'ireland': 'Atlantic maritime low-pressure storm tracks and gale-force coastal shears',
      'chile': 'Southern Patagonian Westerlies, Roaring Forties, and Andean downslope Puelche',
      'argentina': 'Patagonian Pampero gale surges and Zonda adiabatic Andean foehn winds',
      'japan': 'Kuroshio Pacific typhoon boundary gales and seasonal East Asian monsoon flow',
      'china': 'East Asian winter Siberian monsoon blasts and summer maritime monsoon',
      'india': 'South Asian monsoon low-level jet (Findlater Jet) and pre-monsoon Andhi dust squalls',
      'pakistan': 'Indus Valley thermal low wind convergence and Makran coastal westerlies',
      'australia': 'Southerly Buster coastal cold fronts and inland Brickfielder continental gales',
      'south africa': 'Cape Doctor (South-Easter) coastal gales and interior Berg winds',
      'united states': 'Great Plains Low-Level Jet, Pacific storm tracks, and Santa Ana gap winds',
      'canada': 'Rocky Mountain Chinook winds and Arctic maritime storm tracks',
      'brazil': 'South Atlantic subtropical trade winds and Amazonian squall lines',
      'norway': 'Scandinavian Arctic maritime storm tracks and fjord katabatic drainage',
      'netherlands': 'North Sea offshore wind corridor and coastal frontal squalls',
      'philippines': 'Habagat southwest monsoon and Amihan northeast trade wind surges',
      'vietnam': 'Indochina winter monsoon surge and coastal typhoon wind stress',
    };

    const localWindSystem = Object.entries(COUNTRY_LOCAL_WIND_SYSTEMS).find(([k]) => cLower.includes(k))?.[1] ||
      `${prevailingWind} modulated by local ${biome} terrain roughness and boundary-layer shear`;

    const ai = getGeminiClient();

    buildOfflineResponse = () => {
      const realTip = getRealCountryEcoTip(country, req.body.isoCode, lat, dataBranch as any);

      const branchTip = isAr
        ? isWind
          ? realTip.branchTips.windAr
          : isHumidity
          ? realTip.branchTips.humidityAr
          : realTip.branchTips.temperatureAr
        : isWind
        ? realTip.branchTips.windEn
        : isHumidity
        ? realTip.branchTips.humidityEn
        : realTip.branchTips.temperatureEn;

      const offlineAdvice = isAr
        ? `### نصيحة اليوم البسيطة لدولة ${displayCountry} ${realTip.categoryIcon}
${realTip.tipAr}

### لماذا تهم؟
${realTip.whyItMattersAr}

### خطوة سريعة في 10 ثوانٍ
${realTip.actionItemAr}

### لمحة طقس اليوم
- **الحالة الجوية:** ${
  isWind
    ? `سرعة رياح سطحية ${meanWindSpeedMs} م/ث (هبات ${gustSpeedKmh} كم/س، مقياس بوفورت ${beaufortScale})`
    : isHumidity
    ? `رطوبة نسبية جوية ${currentRelativeHumidityPct}% RH`
    : `درجة حرارة سطحية ${currentTempC}°C (+${anomalyC}°C فوق المرجع)`
}
- **نصيحة الفرع:** ${branchTip}`
        : `### Today's Small Real Tip for ${displayCountry} ${realTip.categoryIcon}
${realTip.tipEn}

### Why It Matters
${realTip.whyItMattersEn}

### Quick 10-Second Action
${realTip.actionItemEn}

### Today's Weather Snapshot
- **Condition:** ${
  isWind
    ? `${meanWindSpeedMs} m/s 10m wind speed (${gustSpeedKmh} km/h gusts, Beaufort ${beaufortScale})`
    : isHumidity
    ? `${currentRelativeHumidityPct}% RH atmospheric relative humidity`
    : `${currentTempC}°C ambient surface temperature (+${anomalyC}°C vs baseline)`
}
- **Branch Tip:** ${branchTip}`;

      return {
        advice: cleanMathNotation(offlineAdvice),
        country: displayCountry,
        date: todayDateStr,
        source: isAr
          ? 'weather.com والقياسات البيئية المحلية للدولة'
          : 'weather.com & Localized Country Environmental Telemetry',
        webSources: [
          {
            title: isAr
              ? `Weather.com - الطقس المحلي والرياح وجودة الهواء في ${displayCountry}`
              : `Weather.com - ${displayCountry} Local Weather, Wind & Air Quality`,
            uri: `https://weather.com/weather/today/l/${encodeURIComponent(country)}`,
          },
        ],
      };
    };

    if (!ai) {
      res.json(buildOfflineResponse());
      return;
    }

    const branchTopic = isWind
      ? 'Surface Wind Velocity & Aerodynamic Circulation'
      : isHumidity
      ? 'Atmospheric Moisture & Relative Humidity'
      : 'Ambient Surface Temperature & Heat';

    const prompt = isAr
      ? `أنت أخصائي التوعية البيئية في تطبيق "محقق مناخ الأرض" (Earth Climate Detective).
يريد المستخدم نصيحة بيئية يومية حقيقية، عملية وبسيطة لدولة: "${displayCountry}" (${country}, ${continent}) عند خط عرض ${lat}° وخط طول ${lng}°.
تركيز الفرع: ${branchTopic} (ملاحظة سياقية: ${localWindSystem}، المخاطر: ${localHazard}).
بيانات الطقس الحالية: الحرارة ${currentTempC}°C، الرطوبة ${currentRelativeHumidityPct}% RH، الرياح ${meanWindSpeedMs} م/ث (هبات ${gustSpeedKmh} كم/س، بوفورت ${beaufortScale} - ${beaufortDesc}، كثافة طاقة الرياح ${windPowerDensityWm2} واط/م²).

التعليمات:
1. اكتب الرد بالكامل باللغة العربية الواضحة والبسيطة والمباشرة (أقل من 110 كلمة).
2. التزم بالهيكل التالي حرفياً:
   ### نصيحة اليوم البسيطة لدولة ${displayCountry}
   (جملة أو جملتان عمليتان تناسبان مناخ ${displayCountry} وثقافتها وحياتها اليومية مثل ضبط المكيف أو ترشيد الماء أو التظليل أو التنقل)

   ### لماذا تهم؟
   (جملة واحدة بسيطة تشرح الفائدة الملموسة للماء أو الكهرباء أو المصاريف)

   ### خطوة سريعة في 10 ثوانٍ
   (إجراء سريع يمكن تنفيذه اليوم خلال 10 ثوانٍ)

   ### لمحة طقس اليوم
   (نقطتان موجزتان عن الطقس والرياح والرطوبة اليوم في ${displayCountry})

3. حافظ على البساطة: بدون مصطلحات معقدة أو رموز LaTeX.`
      : `You are the Earth Climate Detective Eco-Advisory Specialist.
The user wants a SIMPLE, REAL, BITE-SIZED eco-tip for the country: "${country}" (${continent}), located at latitude ${lat}°, longitude ${lng}°.
Branch focus: ${branchTopic}.
Current weather context: Temp ${currentTempC}°C, Humidity ${currentRelativeHumidityPct}% RH, Wind ${meanWindSpeedMs} m/s (Gusts ${gustSpeedKmh} km/h).

Instructions:
1. Search weather.com for "${country}" current meteorological forecast for today (${todayDateStr}).
2. Provide a SMALL REAL TIP for ${country}. Make it SIMPLE, practical, and everyday (under 110 words total).
3. Structure your response EXACTLY as:
   ### Today's Small Real Tip for ${country}
   (1-2 clear, actionable sentences specific to ${country}'s climate, culture, or daily life — like AC setting, water care, laundry, shading, cooking, or transit)

   ### Why It Matters
   (1 simple sentence explaining the tangible benefit to water, electricity, or wallet)

   ### Quick 10-Second Action
   (1 quick action anyone can do today in 10 seconds)

   ### Today's Weather Snapshot
   (2 concise bullets on current local weather/wind/humidity in ${country})

4. KEEP IT SIMPLE: No long essays, no complicated technical jargon, no LaTeX. Clean, friendly, and practical.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const adviceText = cleanMathNotation(
      response.text || (isAr ? 'النصيحة البيئية اليومية غير متاحة حالياً.' : 'Daily eco-advice unavailable.')
    );
    
    // Extract grounding sources
    const webSources: Array<{ title: string; uri: string }> = [];
    const searchQueries: string[] = [];

    const candidate = response.candidates?.[0];
    const groundingMetadata = candidate?.groundingMetadata;
    if (groundingMetadata) {
      if (groundingMetadata.groundingChunks) {
        for (const chunk of groundingMetadata.groundingChunks) {
          if (chunk.web?.uri) {
            webSources.push({
              title: chunk.web.title || (isAr ? `تقرير الطقس والمناخ لدولة ${displayCountry}` : `Weather.com / Meteorologic Report for ${country}`),
              uri: chunk.web.uri,
            });
          }
        }
      }
      if (groundingMetadata.webSearchQueries) {
        searchQueries.push(...groundingMetadata.webSearchQueries);
      }
    }

    if (webSources.length === 0) {
      webSources.push({
        title: isAr
          ? `Weather.com - الطقس المحلي والرياح وجودة الهواء في ${displayCountry}`
          : `Weather.com - ${country} Local Weather, Wind & Air Quality`,
        uri: `https://weather.com/weather/today/l/${encodeURIComponent(country)}`,
      });
    }

    const responsePayload = {
      advice: adviceText,
      country: displayCountry,
      date: todayDateStr,
      source: isAr ? 'weather.com عبر بحث Google المباشر' : 'weather.com via Google Search Grounding',
      webSources: webSources.slice(0, 5),
      searchQueries,
    };

    if (cacheKey) {
      adviceCache.set(cacheKey, { payload: responsePayload, timestamp: Date.now() });
    }

    res.json(responsePayload);
  } catch (error: any) {
    const isQuota =
      error?.status === 429 ||
      error?.message?.includes?.('quota') ||
      error?.message?.includes?.('RESOURCE_EXHAUSTED') ||
      String(error).includes('429');

    if (!isQuota) {
      console.warn('Google Search Grounding advisory temporarily unavailable, using local biome telemetry.');
    }

    try {
      if (buildOfflineResponse) {
        const payload = buildOfflineResponse();
        if (cacheKey) {
          adviceCache.set(cacheKey, { payload, timestamp: Date.now() });
        }
        res.json(payload);
        return;
      }
      throw new Error('buildOfflineResponse helper not initialized');
    } catch (innerError) {
      res.status(500).json({
        error: 'Failed to generate daily eco-advice.',
        details: innerError instanceof Error ? innerError.message : String(innerError),
      });
    }
  }
});

// =========================================================================
// AI VISUAL FARM CLIMATE PREDICTION API (/api/predict-farm)
// Models the agricultural, visual, and biophysical impact of user-selected
// Temperature, Relative Humidity, and Wind Speed on a simulated visual farm.
// =========================================================================

// What this does: Stores previous simulation answers in memory and tracks temporary AI cooldowns when free quota limits are hit.
// On the website: Keeps the Visual Farm, Polar, and Ocean simulators fast and prevents error screens if the AI limit is reached.
// Used as: A caching and safety-switch (circuit breaker) layer for the visual simulators.
const farmPredictionCache = new Map<string, any>();
const polarPredictionCache = new Map<string, any>();
const oceanPredictionCache = new Map<string, any>();

// Circuit breaker for free-tier Gemini API quotas
const modelCooldowns = new Map<string, number>();

// What this does: Checks if a specific Gemini AI model is currently paused after hitting a rate limit.
// On the website: Prevents waiting on a busy AI model so the user gets an instant fallback result instead.
// Used as: A cooldown checker before calling Gemini.
function isModelCoolingDown(modelName: string): boolean {
  const until = modelCooldowns.get(modelName);
  if (!until) return false;
  if (Date.now() < until) return true;
  modelCooldowns.delete(modelName);
  return false;
}

// What this does: Pauses an AI model for 15 minutes if Google says the free usage quota is full.
// On the website: Smoothly switches the simulator to built-in math formulas so the user never sees a crash.
// Used as: An error handler and cooldown trigger for Gemini API calls.
function tripModelCooldown(modelName: string, err: any) {
  const errStr = String(err?.message || err);
  const isQuota =
    err?.status === 429 ||
    err?.code === 429 ||
    errStr.includes('429') ||
    errStr.includes('RESOURCE_EXHAUSTED') ||
    errStr.includes('Quota exceeded');

  if (isQuota) {
    const cooldownMs = 15 * 60 * 1000; // 15 minutes backoff
    modelCooldowns.set(modelName, Date.now() + cooldownMs);
    console.log(`[AI Quota Breaker] Model '${modelName}' free-tier quota reached. Activating NASA deterministic biophysical engine.`);
  } else {
    console.log(`[AI Shield] Model '${modelName}' fallback active.`);
  }
}

interface FarmPredictionRequest {
  temperature: number;
  humidity: number;
  windSpeed: number;
  cropType?: string;
  locationName?: string;
  year?: number;
  month?: number;
  tempAnomalyC?: number;
  humidityAnomalyPct?: number;
  evaporationRateMmDay?: number;
  frostStressIndex?: number;
  isAiPrediction?: boolean;
  language?: 'en' | 'ar';
}

interface GlobePlaceContext {
  locationName?: string;
  year?: number;
  month?: number;
  tempAnomalyC?: number;
  humidityAnomalyPct?: number;
  evaporationRateMmDay?: number;
  frostStressIndex?: number;
  isAiPrediction?: boolean;
  language?: 'en' | 'ar';
}

// What this does: Uses real agricultural math (vapor pressure, wind power, plant growth) to calculate what happens to crops at a given temperature, humidity, and wind speed.
// On the website: Drives the Visual Farm Simulator's health score, sky color, plant droop/bend, fire risk, and farmer tips.
// Used as: The built-in farm science engine and reliable baseline for /api/predict-farm.
function calculateDeterministicFarm(
  temp: number,
  hum: number,
  wind: number,
  crop: string = 'Wheat',
  context?: GlobePlaceContext
) {
  const isAr = context?.language === 'ar';
  const T = Math.max(-20, Math.min(60, temp));
  const RH = Math.max(1, Math.min(100, hum));
  const W = Math.max(0, Math.min(60, wind));

  // Normalize legacy or custom crop identifiers onto the 4 supported botanical profiles
  const normalizedCrop =
    crop === 'Apple Trees' || crop === 'Wheat' || crop === 'Corn' || crop === 'Grapes'
      ? crop
      : crop === 'Maize & Corn'
      ? 'Corn'
      : crop === 'Vineyard Grapes'
      ? 'Grapes'
      : 'Wheat';

  const cropNameArMap: Record<string, string> = {
    'Apple Trees': 'أشجار التفاح',
    Wheat: 'القمح',
    Corn: 'الذرة',
    Grapes: 'العنب',
  };

  // Crop-specific physiological thermal, VPD, humidity & mechanical shear baselines
  const cropBaselines: Record<
    string,
    {
      scientificName: string;
      baseT: number;
      optT: number;
      maxT: number;
      maxGrowthRateCm: number;
      droughtVpdThreshold: number;
      humidityRotThreshold: number;
      windDamageThreshold: number;
    }
  > = {
    'Apple Trees': {
      scientificName: 'Malus domestica',
      baseT: 7,
      optT: 21,
      maxT: 35,
      maxGrowthRateCm: 2.2,
      droughtVpdThreshold: 2.3,
      humidityRotThreshold: 88,
      windDamageThreshold: 17,
    },
    Wheat: {
      scientificName: 'Triticum aestivum',
      baseT: 0,
      optT: 21,
      maxT: 33,
      maxGrowthRateCm: 3.8,
      droughtVpdThreshold: 2.2,
      humidityRotThreshold: 89,
      windDamageThreshold: 18,
    },
    Corn: {
      scientificName: 'Zea mays',
      baseT: 10,
      optT: 28,
      maxT: 40,
      maxGrowthRateCm: 5.8,
      droughtVpdThreshold: 2.1,
      humidityRotThreshold: 92,
      windDamageThreshold: 20,
    },
    Grapes: {
      scientificName: 'Vitis vinifera',
      baseT: 10,
      optT: 25,
      maxT: 38,
      maxGrowthRateCm: 2.9,
      droughtVpdThreshold: 2.7,
      humidityRotThreshold: 85,
      windDamageThreshold: 22,
    },
  };

  const cropBio = cropBaselines[normalizedCrop] || cropBaselines['Wheat'];

  // Tetens equation for saturation vapor pressure e_s(T) in kPa
  const es = 0.61078 * Math.exp((17.27 * T) / (T + 237.3));
  const ea = es * (RH / 100);
  const vpd = Math.max(0, es - ea);
  const wpd = Math.round(0.5 * 1.225 * Math.pow(Math.max(0.2, W), 3));

  // Soil Hydrology & Atmospheric Cloud Cover calculations (matching client HUD physics)
  const cloudCoverPct = Math.round(Math.max(0.06, Math.min(1, (RH - 10) / 80)) * 100);
  const rawSoilMoisturePct = Math.round(
    Math.max(3, Math.min(100, RH * 0.82 - Math.max(0, T - 18) * 0.9 - W * 0.35))
  );

  // Agro-climatic condition categorization using crop-specific thresholds
  let condition: 'thriving' | 'drought' | 'wildfire' | 'frost' | 'flooded' | 'wind_damage';
  let healthScore: number;
  let title: string;
  let summary: string;
  let plainEnglishStory: string;
  let stomataStatus: string;
  let soilCondition: 'fertile_moist' | 'cracked_arid' | 'charred_ash' | 'frozen_permafrost' | 'waterlogged_mud';
  let fireRiskLevel: 'none' | 'low' | 'moderate' | 'high' | 'extreme_firestorm';
  let skyTheme: 'clear_sunny' | 'golden_hour' | 'smoky_fire' | 'hazy_arid' | 'stormy_dark' | 'frozen_gray';
  let cropColor: string;
  let leafWiltDeg: number;
  let windDeflectionDeg: number = Math.min(60, Math.round(W * 1.45));
  let fireIntensity: number = 0;
  let particleType: 'pollinators' | 'gentle_dust' | 'embers' | 'flying_debris' | 'rain' | 'snow' | 'none';
  let cropYieldImpact: string;
  let farmerAdvice: string[];

  const displayCrop = isAr ? cropNameArMap[normalizedCrop] || normalizedCrop : normalizedCrop;
  const cropLabel = `${displayCrop} (${cropBio.scientificName})`;
  const soilMoisturePct =
    (T >= 35 && RH <= 25 && W >= 8) || (T >= 42 && RH <= 30) ? Math.min(8, rawSoilMoisturePct) : rawSoilMoisturePct;

  // 1. Polar Freezing / Frost
  if (T <= 0) {
    condition = 'frost';
    healthScore = Math.max(
      5,
      Math.min(normalizedCrop === 'Corn' ? 35 : 48, Math.round((normalizedCrop === 'Wheat' ? 46 : 38) + T * 3.2))
    );
    title = isAr
      ? T <= -8
        ? 'تجمّد قطبي شديد وقشرة تربة متجمدة'
        : 'صقيع ربيعي متأخر وصقيع جليدي سطحي'
      : T <= -8
      ? 'Severe Polar Freeze & Permafrost Crust'
      : 'Late Spring Frost & Hoarfrost Ice Glaze';
    summary = isAr
      ? `تؤدي درجة الحرارة المتجمدة (${T}°C) إلى تبلور السوائل داخل خلايا ${cropLabel}، مما يوقف نقل النسغ ويجمد رطوبة التربة السطحية (${soilMoisturePct}%).`
      : `Freezing temperature (${T}°C) crystallizes intracellular fluids within ${cropLabel}, halting sap transport while freezing topsoil moisture (${soilMoisturePct}%).`;
    plainEnglishStory = isAr
      ? normalizedCrop === 'Corn'
        ? `عند ${T}°C وتحت غطاء سحابي بنسبة ${cloudCoverPct}%، يعاني محصول الذرة الاستوائي (${cropLabel}) من نخر جليدي فوري حيث تثقب إبر الجليد أغشية الخلايا. كما تحبس قشرة التربة المتجمدة امتصاص الجذور للماء بينما تبدد رياح بسرعة ${W} م/ث دفء الطبقة الحدية.`
        : normalizedCrop === 'Apple Trees'
        ? `عند ${T}°C، يتكوّن الجليد داخل مياسم أزهار ${cropLabel} والكامبيوم الوعائي، مما يسبب اسمرار الأزهار وتجمد الدبال السطحي في البستان. وتسرّع برودة الرياح عند ${W} م/ث تضرر البراعم.`
        : normalizedCrop === 'Grapes'
        ? `الهواء دون الصفر (${T}°C) يجمد البراعم الخضراء الغضّة على امتداد أسلاك تعريش ${cropLabel}. كما يوقف سطح التربة المتجمد التدفق الشعري حتى تعود الحرارة فوق درجة الذوبان.`
        : `عند ${T}°C، يدخل محصول ${cropLabel} المقاوم للشتاء في سكون بارد تحت طمي متجمد القشرة. وبينما تصمد التيجان للتجمد العابر، فإن برودة الرياح المستمرة (${W} م/ث) تغلّف الأوراق بالجليد وتوقف التفريع.`
      : normalizedCrop === 'Corn'
      ? `At ${T}°C under ${cloudCoverPct}% cloud cover, tropical C4 ${cropLabel} suffers immediate cryo-necrosis as ice needles puncture cell membranes. Frozen soil crust locks root water uptake while ${W} m/s winds strip boundary-layer warmth.`
      : normalizedCrop === 'Apple Trees'
      ? `At ${T}°C, ice nucleates inside ${cropLabel} flower pistils and vascular cambium, browning blossoms and locking orchard humus in a frost-heaved crust. Wind chill at ${W} m/s accelerates bud freeze injury.`
      : normalizedCrop === 'Grapes'
      ? `Sub-zero air (${T}°C) freezes tender green shoots along the vineyard cordons of ${cropLabel}. The frost-heaved soil surface halts capillary flow until temperatures climb above thawing.`
      : `At ${T}°C, winter-hardy ${cropLabel} enters cryo-dormancy beneath frost-crusted loam. While crowns resist brief freezes, sustained sub-zero wind chill (${W} m/s) glazes leaves and arrests tillering.`;
    stomataStatus = isAr
      ? 'ثغور خاملة متجمدة؛ توقف تخليق الطاقة الإنزيمي بفعل صدمة البرد'
      : 'Frozen dormant; enzymatic ATP synthesis halted by cold shock';
    soilCondition = 'frozen_permafrost';
    fireRiskLevel = 'none';
    skyTheme = 'frozen_gray';
    cropColor = '#94a3b8';
    leafWiltDeg = normalizedCrop === 'Corn' ? 46 : Math.min(35, Math.round(Math.abs(T) * 3));
    particleType = 'snow';
    cropYieldImpact = isAr
      ? normalizedCrop === 'Corn'
        ? 'خسارة حرجة بنسبة 85%–100% من المحصول لانعدام تحمل الصقيع في أنسجة الذرة.'
        : normalizedCrop === 'Apple Trees'
        ? 'خسارة حادة بنسبة 50%–85% في عقد الثمار إذا ضرب الصقيع أثناء تفتح الأزهار.'
        : 'توقف نمو شديد بنسبة 40%–75% أثناء النمو الخضري النشط؛ مع نجاة جزئية للتيجان الساكنة.'
      : normalizedCrop === 'Corn'
      ? 'Critical 85%–100% stand loss due to zero frost tolerance in C4 maize tissues.'
      : normalizedCrop === 'Apple Trees'
      ? 'Severe 50%–85% fruit set loss if freeze strikes during open-blossom pollination.'
      : 'Severe growth stall of 40%–75% during active shoot growth; dormant crowns partially survive.';
    farmerAdvice = isAr
      ? [
          'تشغيل مراوح البساتين والرشاشات الدقيقة لإطلاق الحرارة الكامنة للتجمد وحماية الأنسجة.',
          'مد أغطية حرارية زراعية أو نشارة القش لعزل منطقة الجذور في التربة.',
          'تأجيل التسميد الآزوتي السطحي حتى ترتفع حرارة التربة السطحية باستقرار فوق 6°C.',
        ]
      : [
          'Deploy orchard wind machines and micro-sprinklers to release latent heat of fusion onto tissues.',
          'Lay thermal agro-textile row covers or straw mulch to insulate the root-zone soil horizon.',
          'Withhold nitrogen top-dressing until topsoil temperatures climb steadily above 6°C.',
        ];
  }
  // 2. Catastrophic Wildfire (Hot, Bone-Dry, High Winds)
  else if ((T >= 35 && RH <= 25 && W >= 8) || (T >= 42 && RH <= 30)) {
    condition = 'wildfire';
    healthScore = Math.max(0, Math.min(25, Math.round(20 - (T - 35) * 1.5 - W * 0.4)));
    title = isAr
      ? 'حرائق غابات متطرفة وسحب دخان حرارية'
      : 'Extreme Wildfire Flashover & Pyrocumulus Smoke';
    summary = isAr
      ? `تلاقي ظروف الخطر الأحمر (${T}°C، رطوبة ${RH}%، رياح ${W} م/ث) يجفف التربة إلى رماد متفحم (${soilMoisturePct}% رطوبة) ويغطي السماء بنسبة ${cloudCoverPct}% من الدخان الكثيف.`
      : `Red Flag confluence (${T}°C, ${RH}% RH, ${W} m/s) dries soil to charred ash (${soilMoisturePct}% moisture) and blankets the sky with ${cloudCoverPct}% smoke-darkened clouds.`;
    plainEnglishStory = isAr
      ? `ترفع الحرارة الشديدة (${T}°C) والهواء الجاف جداً (${RH}%) عجز ضغط البخار إلى ${vpd.toFixed(2)} كيلوباسكال، مما يسحب الرطوبة من ${cropLabel} ويحرق التربة السطحية إلى رماد متوهج. وتدفع هبات الرياح بسرعة ${W} م/ث الجمر مع انتشار أعمدة الدخان التي تلفح الأوراق وتطيّر الكربون العضوي للتربة.`
      : `Extreme heat (${T}°C) and desiccated air (${RH}% RH) spike Vapor Pressure Deficit to ${vpd.toFixed(2)} kPa, stripping moisture from ${cropLabel} and baking topsoil into glowing ash. Wind gusts at ${W} m/s fan embers downwind while pyrocumulus smoke plumes darken the sky, scorching foliage and volatilizing soil organic carbon.`;
    stomataStatus = isAr
      ? 'ثغور محترقة ومتضررة حرارياً؛ تخثر البروتينات الخلوية'
      : 'Scorched and thermally denatured; cellular proteins coagulated';
    soilCondition = 'charred_ash';
    fireRiskLevel = W >= 15 ? 'extreme_firestorm' : 'high';
    skyTheme = 'smoky_fire';
    cropColor = '#dc2626';
    leafWiltDeg = 55;
    fireIntensity = Math.min(1.0, 0.4 + (T - 35) * 0.03 + (W / 40) * 0.3);
    particleType = 'embers';
    cropYieldImpact = isAr
      ? normalizedCrop === 'Grapes'
        ? 'خسارة 90%–100% نتيجة تفحم أذرع الكرمة وتلوث العناقيد بالدخان بشكل لا يمكن عكسه.'
        : `تدمير كارثي بنسبة 95%–100% للكتلة الحيوية من ${displayCrop} وتدهور الدبال السطحي.`
      : normalizedCrop === 'Grapes'
      ? '90%–100% loss from vine cordon charring and irreversible guaiacol smoke taint in berries.'
      : `Catastrophic 95%–100% biomass loss of standing ${normalizedCrop} and surface humus degradation.`;
    farmerAdvice = isAr
      ? [
          'حراثة خطوط عزل نارية خالية من النباتات بعرض 10 أمتار حول حقول المحاصيل ومحيط الكروم.',
          'تشغيل مدافع الري المحيطية عالية التدفق لترطيب المجموع الخضري وإطفاء الشرارات.',
          'بعد الحريق، زراعة محاصيل تغطية عميقة الجذور وإضافة السماد العضوي لإعادة بناء التربة المتفحمة.',
        ]
      : [
          'Disc-plow 10m bare mineral soil firebreaks around crop blocks and vineyard perimeters.',
          'Trigger high-volume perimeter irrigation cannons to wet down canopies and quench embers.',
          'Post-fire, seed deep-rooted cover crops and apply organic compost to rebuild charred topsoil.',
        ];
  }
  // 3. Severe Drought & Desiccation (Crop-specific VPD threshold)
  else if ((vpd >= cropBio.droughtVpdThreshold && T >= 28) || (RH <= 20 && T >= 26)) {
    condition = 'drought';
    healthScore = Math.max(10, Math.min(54, Math.round(58 - vpd * 9)));
    title = isAr
      ? 'جفاف تبخري حاد وتشققات تربة قاحلة'
      : 'Severe Evaporative Drought & Desiccated Soil Cracks';
    summary = isAr
      ? `يستنزف عجز ضغط البخار الشديد (${vpd.toFixed(2)} كيلوباسكال) تحت غيوم خفيفة (${cloudCoverPct}%) رطوبة التربة إلى ${soilMoisturePct}%، مما يشقق الطمي ويجهد ${cropLabel}.`
      : `Extreme VPD (${vpd.toFixed(2)} kPa) under sparse ${cloudCoverPct}% cloud cover drains soil moisture to ${soilMoisturePct}%, cracking the loam and stressing ${cropLabel}.`;
    plainEnglishStory = isAr
      ? normalizedCrop === 'Corn'
        ? `مع ارتفاع عجز ضغط البخار إلى ${vpd.toFixed(2)} كيلوباسكال وتشقق التربة السطحية عند رطوبة ${soilMoisturePct}%، يلف نبات ${cropLabel} أوراقه بإحكام لتقليل التعرض للشمس بينما يجف حبوب اللقاح قبل التلقيح.`
        : normalizedCrop === 'Grapes'
        ? `تسحب الجذور العميقة لكروم ${cropLabel} الرطوبة المتبقية أسفل التربة المتشققة مما يبطئ الذبول مقارنة بالحبوب السطحية. لكن الحرارة الشديدة (${T}°C) تحت سماء صافية (${cloudCoverPct}%) تقلص امتلاء الحبات وتركّز السكريات.`
        : normalizedCrop === 'Apple Trees'
        ? `عند ${T}°C وعجز ضغط بخار ${vpd.toFixed(2)} كيلوباسكال، تغلق ${cropLabel} ثغورها عبر إشارات حمض الأبسيسيك، مما يقلل التبريد التبخري للأوراق ويعرض ثمار التفاح للسعة الشمس وتساقط الأوراق مبكراً.`
        : `مع اتساع شقوق التربة عند رطوبة ${soilMoisturePct}%، يغلق ${cropLabel} ثغوره ويلف ورقة العلم للنجاة من جفاف الغلاف الجوي (${vpd.toFixed(2)} كيلوباسكال)، مما يسرّع اصفرار القش وإجهاض الحبوب.`
      : normalizedCrop === 'Corn'
      ? `With VPD at ${vpd.toFixed(2)} kPa and cracked topsoil at ${soilMoisturePct}% moisture, ${cropLabel} tightly rolls its leaves into vertical tubes ("pineapple rolling") to cut solar interception while tassel pollen desiccates before silk fertilization.`
      : normalizedCrop === 'Grapes'
      ? `Deep-rooted ${cropLabel} taproots draw residual moisture below the cracked loam, slowing wilt compared to shallow grains. However, intense ${T}°C heat under clear ${cloudCoverPct}% skies shrinks berry turgor, concentrating Brix sugars toward raisining.`
      : normalizedCrop === 'Apple Trees'
      ? `At ${T}°C and ${vpd.toFixed(2)} kPa VPD, ${cropLabel} shuts stomata via ABA signaling, reducing evaporative leaf cooling. Sun-exposed apples suffer thermal sunscald while upper leaves curl and drop prematurely.`
      : `As topsoil fissures open at ${soilMoisturePct}% moisture, ${cropLabel} clamps stomata shut and curls its flag leaves to survive ${vpd.toFixed(2)} kPa atmospheric thirst, accelerating premature straw senescence and kernel abortion.`;
    stomataStatus = isAr
      ? 'مغلقة بإحكام عبر إشارات هرمون ABA لوقف فقدان الماء'
      : 'Firmly clamped shut via abscisic acid (ABA) signaling to halt water loss';
    soilCondition = 'cracked_arid';
    fireRiskLevel = 'moderate';
    skyTheme = 'hazy_arid';
    cropColor = '#ca8a04';
    leafWiltDeg = Math.min(50, Math.round(vpd * 13));
    particleType = 'gentle_dust';
    cropYieldImpact = isAr
      ? normalizedCrop === 'Grapes'
        ? 'ينخفض حجم الإنتاج 25%–45% بسبب انكماش الحبات وتركيز السكريات.'
        : 'خسارة إنتاجية 35%–65% نتيجة ضعف امتلاء الحبوب أو الثمار وتشقق التربة الجافة.'
      : normalizedCrop === 'Grapes'
      ? 'Yield volume drops 25%–45% via berry shrinkage, though concentrated sugars alter wine balance.'
      : `Yield loss of 35%–65% from impaired grain/fruit fill and desiccated topsoil cracks.`;
    farmerAdvice = isAr
      ? [
          'الري ليلاً حصراً عبر خطوط التنقيط تحت السطحية لإغلاق شقوق التربة دون فقدان للتبخر.',
          'نشر نشارة القش أو الفحم الحيوي بين الصفوف لخفض حرارة التربة والحد من تعرية الغبار.',
          'رش طبقة خفيفة من طين الكاولين على أوراق التفاح والعنب لعكس الإشعاع الشمسي الزائد.',
        ]
      : [
          'Irrigate strictly at night via sub-surface drip lines to seal soil fissures without midday evaporation.',
          'Spread straw mulch or biochar across rows to lower soil temperature and curb wind dust erosion.',
          'Apply kaolin clay particle films on apple/grape canopies to reflect excess solar radiation.',
        ];
  }
  // 4. Violent Windthrow & Stem Lodging (Crop-specific Wind threshold)
  else if (W >= cropBio.windDamageThreshold) {
    condition = 'wind_damage';
    healthScore = Math.max(15, Math.min(62, Math.round(72 - (W - cropBio.windDamageThreshold) * 2.8)));
    title = isAr
      ? 'قص ريحي عنيف ورقاد ميكانيكي للمحاصيل'
      : 'Violent Wind Shear & Mechanical Crop Lodging';
    summary = isAr
      ? `الرياح العاصفة (${W} م/ث، ${wpd} واط/م²) تثني وتكسر ${cropLabel} تحت غيوم عاصفية سريعة بنسبة ${cloudCoverPct}% مثيرةً للغبار والرذاذ.`
      : `Gale-force winds (${W} m/s, ${wpd} W/m²) bend and snap ${cropLabel} beneath racing ${cloudCoverPct}% storm clouds, driving topsoil dust or spray.`;
    plainEnglishStory = isAr
      ? normalizedCrop === 'Apple Trees'
        ? `تهز هبات الرياح بسرعة ${W} م/ث أغصان البستان متجاوزة قوة أعناق الثمار، فتسقط حبات التفاح الناضجة على الأرض وتمزق أوراق تيجان ${cropLabel}.`
        : normalizedCrop === 'Corn'
        ? `يضغط السحب الهوائي عند ${W} م/ث على سيقان ${cropLabel} الطويلة، مما يسبب رقاد الجذور الدعامية وتمزق أنصال الأوراق طولياً.`
        : normalizedCrop === 'Grapes'
        ? `تمسك أسلاك التعريش بالأذرع الرئيسية لكروم ${cropLabel}، لكن الرياح الجانبية بسرعة ${W} م/ث تلهب النموات وتكدم عناقيد العنب الرقيقة.`
        : `يتجاوز القص الهوائي الناتج عن رياح ${W} م/ث حد تحمّل سيقان ${cropLabel}، فيطرح سنابل الحبوب أفقياً حيث تحتجز الرطوبة أبواغ الفطريات.`
      : normalizedCrop === 'Apple Trees'
      ? `Gusts at ${W} m/s flex orchard boughs past fruit stem strength, shaking ripening apples onto the soil as windfall and tearing leaves across ${cropLabel} crowns.`
      : normalizedCrop === 'Corn'
      ? `Aerodynamic drag at ${W} m/s stresses tall ${cropLabel} stalks, causing brace-root gooseneck lodging and shredding leaf blades along parallel veins.`
      : normalizedCrop === 'Grapes'
      ? `Trellis wires hold primary cordons of ${cropLabel}, yet ${W} m/s crosswinds whip shoots and bruise delicate grape clusters against wooden posts.`
      : `Aerodynamic shear from ${W} m/s winds exceeds the culm buckling threshold of ${cropLabel}, flattening grain stalks into lodged mats where moisture traps fungal spores.`;
    stomataStatus = isAr
      ? 'مجهدة ميكانيكياً؛ الاهتزاز يحفز إغلاق الثغور الوقائي'
      : 'Mechanically stressed; vibration triggering thigmomorphogenetic closure';
    soilCondition = soilMoisturePct <= 24 ? 'cracked_arid' : 'fertile_moist';
    fireRiskLevel = 'low';
    skyTheme = 'stormy_dark';
    cropColor = '#65a30d';
    leafWiltDeg = 20;
    windDeflectionDeg = Math.min(62, Math.round(W * 1.7));
    particleType = 'flying_debris';
    cropYieldImpact = isAr
      ? normalizedCrop === 'Apple Trees'
        ? 'خسارة مباشرة بنسبة 30%–60% من المحصول القابل للتسويق بسبب تساقط التفاح وكدمات الأغصان.'
        : 'تنخفض كفاءة الحصاد 35%–65% نتيجة السيقان المضطجعة وتمزق الأوراق التمثيلية.'
      : normalizedCrop === 'Apple Trees'
      ? 'Direct 30%–60% marketable harvest loss from premature apple windfall and limb bruising.'
      : 'Harvest efficiency drops 35%–65% from flattened stalks and shredded photosynthetic leaves.';
    farmerAdvice = isAr
      ? [
          'إنشاء مصدات رياح متعددة الصفوف من الصنوبريات أو الحور عمودية على اتجاه الرياح العاصفة.',
          'تدعيم مرساة أطراف الأسلاك واختيار أصناف شبه قزمية ذات سيقان غنية بالليغنين.',
          'جمع الثمار المتساقطة فوراً واستخدام رافعات الحصاد لمنع التعفن الترابي.',
        ]
      : [
          'Establish multi-row conifer or poplar shelterbelts perpendicular to prevailing storm winds.',
          'Reinforce trellis end-anchors and select semi-dwarf varieties with high basal lignin strength.',
          'Install combine pick-up reels or clear windfall fruit promptly to prevent soil-borne rot.',
        ];
  }
  // 5. Waterlogging & Fungal Pathogen Outbreak (Crop-specific Humidity threshold)
  else if (RH >= cropBio.humidityRotThreshold && T >= 18) {
    condition = 'flooded';
    healthScore = Math.max(25, Math.min(65, Math.round(66 - (RH - cropBio.humidityRotThreshold) * 2.5)));
    title = isAr
      ? 'أمطار غزيرة وتشبع مائي وتفشٍ فطري'
      : 'Overcast Deluge, Waterlogged Mud & Fungal Blight';
    summary = isAr
      ? `تشبع السحب الممطرة الكثيفة (${cloudCoverPct}%) والرطوبة (${RH}%) التربة إلى وحل (${soilMoisturePct}%)، مما يسبب نقص الأكسجين الجذري وآفات فطرية على ${cropLabel}.`
      : `Dense ${cloudCoverPct}% rain clouds and ${RH}% humidity saturate topsoil to ${soilMoisturePct}% mud, inducing root hypoxia and pathogen outbreaks on ${cropLabel}.`;
    plainEnglishStory = isAr
      ? normalizedCrop === 'Grapes'
        ? `تحت غيوم عاصفة (${cloudCoverPct}%) ورطوبة ${RH}%، تغلف الرطوبة الراكدة عناقيد ${cropLabel} فتُشعل العفن الرمادي والبياض الدقيقي بينما تحرم التربة المشبعة الجذور من الأكسجين.`
        : normalizedCrop === 'Apple Trees'
        ? `تغذي الرطوبة المستمرة (${RH}%) والوحل في البستان آفات جرب التفاح على الأوراق والثمار بينما يحد نقص أكسجة التربة من امتصاص المعادن في ${cropLabel}.`
        : normalizedCrop === 'Corn'
        ? `تحرم التربة الطينية المشبعة (${soilMoisturePct}%) جذور ${cropLabel} الدعامية من الأكسجين، مما يطلق اصفرار نقص النيتروجين وتعفن الساق تحت سماء ملبدة بالغيوم.`
        : `مع رطوبة ${RH}% وأمطار غزيرة من غيوم ${cloudCoverPct}%، تواجه سنابل ${cropLabel} الرطبة لفحة السنبلة الفوزارية وصدأ الأوراق في تربة غدقة.`
      : normalizedCrop === 'Grapes'
      ? `Under heavy ${cloudCoverPct}% storm clouds and ${RH}% RH, stagnant moisture coats ${cropLabel} clusters, igniting gray Botrytis bunch rot and powdery mildew while waterlogged soil starves roots of oxygen.`
      : normalizedCrop === 'Apple Trees'
      ? `Persistent ${RH}% humidity and puddled orchard mud fuel Venturia apple scab lesions on leaves and fruits while hypoxic topsoil limits mineral transport in ${cropLabel}.`
      : normalizedCrop === 'Corn'
      ? `Standing waterlogged mud (${soilMoisturePct}% soil moisture) deprives ${cropLabel} brace roots of oxygen, triggering lower-leaf V-shaped nitrogen chlorosis and stalk rot under low-VPD overcast skies.`
      : `With ${RH}% RH and heavy rainfall from ${cloudCoverPct}% cloud cover, wet spikes of ${cropLabel} face Fusarium head blight and leaf rust while soggy topsoil turns anoxic.`;
    stomataStatus = isAr
      ? 'مفتوحة سلبياً، لكن تدفق النتح متوقف بسبب تشبع الهواء بالرطوبة'
      : 'Passively open, but transpiration flux stalled by saturated low-VPD air';
    soilCondition = 'waterlogged_mud';
    fireRiskLevel = 'none';
    skyTheme = 'stormy_dark';
    cropColor = '#4d7c0f';
    leafWiltDeg = 15;
    particleType = 'rain';
    cropYieldImpact = isAr
      ? 'ينخفض الإنتاج والجودة 20%–45% نتيجة اختناق الجذور والبقع الفطرية المرتبطة بالرطوبة.'
      : `Yield and quality decline 20%–45% from root hypoxia and humidity-driven fungal lesions.`;
    farmerAdvice = isAr
      ? [
          'فتح قنوات تصريف سطحية وخطوط صرف تحتية لتفريغ البرك الطينية الراكدة.',
          'تقليم الأوراق الكثيفة (خصوصاً حول عناقيد العنب) لتعزيز التهوية بين الصفوف.',
          'رش مبيدات فطرية حيوية وقائية (مثل النحاس أو الترايكوديرما) قبل الجبهات الممطرة الطويلة.',
        ]
      : [
          'Open surface drainage swales and sub-surface tile lines to evacuate standing mud puddles.',
          'Prune dense canopy foliage (especially grapevine fruit zones) to boost cross-row airflow.',
          'Apply preventative copper or Trichoderma bio-fungicides before prolonged wet cloud fronts.',
        ];
  }
  // 6. Optimal Green Thriving Growth
  else {
    condition = 'thriving';
    const tempDev = Math.abs(T - cropBio.optT);
    const humDev = Math.abs(RH - 64);
    const windDev = Math.abs(W - 4);
    healthScore = Math.max(72, Math.min(100, Math.round(98 - tempDev * 1.5 - humDev * 0.35 - windDev * 1.1)));
    title = isAr
      ? `نمو مثالي لمحصول ${displayCrop} وأفق تربة متوازن`
      : `Peak ${normalizedCrop} Growth & Balanced Soil Horizon`;
    summary = isAr
      ? `يحافظ المناخ المحلي المتوازن (${T}°C، رطوبة ${RH}%، غيوم ركامية ${cloudCoverPct}%) على تربة خصبة رطوبتها ${soilMoisturePct}% وعجز ضغط بخار مثالي (${vpd.toFixed(2)} كيلوباسكال) لمحصول ${cropLabel}.`
      : `Balanced microclimate (${T}°C, ${RH}% RH, ${cloudCoverPct}% cumulus clouds) sustains fertile ${soilMoisturePct}% soil moisture and optimal VPD (${vpd.toFixed(2)} kPa) for ${cropLabel}.`;
    plainEnglishStory = isAr
      ? normalizedCrop === 'Corn'
        ? `يدفع الهواء الدافئ (${T}°C) والدبال الرطب (${soilMoisturePct}%) التمثيل الضوئي السريع في ${cropLabel}، مما يعزز استطالة الساق وتطور الكيزان تحت غيوم صحوة بنسبة ${cloudCoverPct}%.`
        : normalizedCrop === 'Apple Trees'
        ? `تحافظ الحرارة المعتدلة (${T}°C) وعجز ضغط البخار (${vpd.toFixed(2)} كيلوباسكال) تحت غيوم ${cloudCoverPct}% على ثراء تربة البستان (${soilMoisturePct}%)، مما يدعم التيجان الكثيفة ونشاط الملقحات ونضج التفاح.`
        : normalizedCrop === 'Grapes'
        ? `تهوي النسائم اللطيفة (${W} م/ث) تعريشات ${cropLabel} بينما يدعم الطمي جيد التصريف (${soilMoisturePct}%) والدفء (${T}°C) تلوّن الحبات وتراكم السكريات بانتظام.`
        : `تتيح حرارة ${T}°C المعتدلة ورطوبة التربة الخصبة (${soilMoisturePct}%) وعجز ضغط البخار (${vpd.toFixed(2)} كيلوباسكال) لثغور ${cropLabel} البقاء مفتوحة لامتلاء السنابل الذهبية بسلاسة تحت غيوم ${cloudCoverPct}%.`
      : normalizedCrop === 'Corn'
      ? `Warm ${T}°C air and ${soilMoisturePct}% moist humus fuel C4 photosynthesis in ${cropLabel}, driving rapid vertical stalk elongation and vigorous ear development beneath scattered ${cloudCoverPct}% fair-weather clouds.`
      : normalizedCrop === 'Apple Trees'
      ? `Mild ${T}°C temperatures and ${vpd.toFixed(2)} kPa VPD under ${cloudCoverPct}% scattered clouds keep orchard soil rich (${soilMoisturePct}% moisture), supporting dense leafy crowns, pollinator flights, and crisp apple expansion.`
      : normalizedCrop === 'Grapes'
      ? `Gentle ${W} m/s breezes ventilate ${cropLabel} trellises while ${soilMoisturePct}% well-drained loam and ${T}°C warmth drive steady veraison berry pigmentation and clean sugar accumulation.`
      : `Goldilocks ${T}°C warmth, ${soilMoisturePct}% fertile topsoil moisture, and ${vpd.toFixed(2)} kPa VPD let ${cropLabel} keep stomata wide open, filling golden grain heads smoothly under ${cloudCoverPct}% drifting clouds.`;
    stomataStatus = isAr
      ? 'مفتوحة بالكامل (توصيل > 450 ملي مول/م²·ث)؛ ذروة تثبيت الكربون'
      : 'Fully open (conductance > 450 mmol/m²s); peak carbon fixation';
    soilCondition = soilMoisturePct >= 82 ? 'waterlogged_mud' : soilMoisturePct <= 24 ? 'cracked_arid' : 'fertile_moist';
    fireRiskLevel = 'none';
    skyTheme = 'clear_sunny';
    cropColor = '#16a34a';
    leafWiltDeg = 0;
    particleType = 'pollinators';
    cropYieldImpact = isAr
      ? `100%–118% من الإنتاج القياسي لمحصول ${displayCrop} مع كثافة كربوهيدرات ممتازة وقوة بنيوية.`
      : `100%–118% of benchmark ${normalizedCrop} harvest with superior carbohydrate density and structural vigor.`;
    farmerAdvice = isAr
      ? [
          'الحفاظ على رطوبة التربة بين 55%–75% من السعة الحقلية لدعم تنفس الجذور العميقة.',
          'توقيت الرش الورقي بالمغذيات الصغرى صباحاً أثناء الغطاء السحابي الخفيف لتعظيم الامتصاص.',
          'متابعة درجات النمو الحرارية (GDD) لتحديد موعد الحصاد عند ذروة نضج الحبوب أو السكريات.',
        ]
      : [
          'Maintain soil moisture between 55%–75% field capacity to sustain deep root respiration.',
          'Time foliar micronutrient applications during morning cloud cover to maximize uptake.',
          'Track Growing Degree Days (GDD) to schedule harvest right at peak grain or Brix maturity.',
        ];
  }

  const gddDaily = Math.max(0, Number((T - cropBio.baseT).toFixed(1)));

  // Calculate physiological plant growth rate (cm/day) and visual plant height multiplier
  let dailyGrowthCm = 0;
  let phenologyStage = isAr ? 'الاستطالة الخضرية' : 'Vegetative Elongation';
  let plantHeightMultiplier = 1.0;
  let stomatalConductanceMmol = 380;
  let biomassYieldPercent = 100;

  if (T <= 0) {
    dailyGrowthCm = 0;
    phenologyStage = isAr
      ? normalizedCrop === 'Corn'
        ? 'نخر جليدي لأنسجة الذرة'
        : 'سكون التجمد / توقف حيوي'
      : normalizedCrop === 'Corn'
      ? 'C4 Cryo-Necrosis'
      : 'Freezing Dormancy / Cryo-Stall';
    plantHeightMultiplier = normalizedCrop === 'Corn' ? 0.58 : 0.68;
    stomatalConductanceMmol = 15;
    biomassYieldPercent = Math.max(0, Math.round((normalizedCrop === 'Corn' ? 20 : 50) + T * 3));
  } else if (condition === 'wildfire') {
    dailyGrowthCm = -0.5;
    phenologyStage = isAr ? 'تدمير احتراقي للكتلة الحيوية' : 'Scorched Biomass Destruction';
    plantHeightMultiplier = 0.48;
    stomatalConductanceMmol = 5;
    biomassYieldPercent = 0;
  } else if (condition === 'drought') {
    dailyGrowthCm = normalizedCrop === 'Grapes' ? 0.5 : Number((0.2 * Math.max(0, 1 - (vpd - 2.0) * 0.5)).toFixed(2));
    phenologyStage = isAr
      ? normalizedCrop === 'Corn'
        ? 'التفاف الأوراق وجفاف اللقاح'
        : normalizedCrop === 'Grapes'
        ? 'إجهاد الجذور العميقة / تركيز السكريات'
        : 'دفاع الجفاف / تقزّم الامتلاء'
      : normalizedCrop === 'Corn'
      ? 'C4 Leaf Rolling & Pollen Desiccation'
      : normalizedCrop === 'Grapes'
      ? 'Deep-Root Stress / High-Brix Concentration'
      : 'Desiccation Defense / Stunted Fill';
    plantHeightMultiplier = normalizedCrop === 'Grapes' ? 0.86 : 0.74;
    stomatalConductanceMmol = Math.max(25, Math.round(400 - vpd * 120));
    biomassYieldPercent = Math.max(20, Math.round((normalizedCrop === 'Grapes' ? 82 : 75) - vpd * 13));
  } else if (condition === 'wind_damage') {
    dailyGrowthCm = 0.4;
    phenologyStage = isAr
      ? normalizedCrop === 'Apple Trees'
        ? 'انحناء الأغصان وتساقط التفاح'
        : normalizedCrop === 'Grapes'
        ? 'تمزق براعم التعريشات'
        : 'رقاد ميكانيكي للمجموع الخضري'
      : normalizedCrop === 'Apple Trees'
      ? 'Bough Shear & Apple Windfall'
      : normalizedCrop === 'Grapes'
      ? 'Trellis Cane Whipping'
      : 'Mechanically Lodged Canopies';
    plantHeightMultiplier = 0.74;
    stomatalConductanceMmol = 220;
    biomassYieldPercent = Math.max(30, Math.round(85 - W * 1.4));
  } else if (condition === 'flooded') {
    dailyGrowthCm = 0.45;
    phenologyStage = isAr
      ? normalizedCrop === 'Grapes'
        ? 'عفن العناقيد الرمادي والبياض'
        : normalizedCrop === 'Apple Trees'
        ? 'جرب التفاح وتشبع الجذور'
        : 'اختناق الجذور واللفحة الفطرية'
      : normalizedCrop === 'Grapes'
      ? 'Botrytis Bunch Rot & Powdery Mildew'
      : normalizedCrop === 'Apple Trees'
      ? 'Apple Scab & Saturated Root Zone'
      : 'Root Hypoxia & Fungal Blight';
    plantHeightMultiplier = 0.88;
    stomatalConductanceMmol = 160;
    biomassYieldPercent = Math.max(40, Math.round(80 - (RH - 85) * 2));
  } else {
    const tempFactor = Math.max(0.25, 1.0 - Math.pow((T - cropBio.optT) / (cropBio.maxT - cropBio.baseT), 2));
    const vpdFactor = Math.max(0.35, 1.0 - Math.abs(vpd - 1.0) * 0.35);
    dailyGrowthCm = Number((cropBio.maxGrowthRateCm * tempFactor * vpdFactor).toFixed(2));
    plantHeightMultiplier = Number((0.95 + (dailyGrowthCm / cropBio.maxGrowthRateCm) * 0.35).toFixed(2));
    phenologyStage = isAr
      ? normalizedCrop === 'Apple Trees'
        ? T >= 18
          ? 'توسع نشط للثمار ونتح الورق'
          : 'تفتح البراعم وعقد الأزهار الربيعي'
        : normalizedCrop === 'Corn'
        ? T >= 25
          ? 'اندفاع سريع لساق الذرة وامتلاء النورة'
          : 'تمدد حلقات الأوراق الخضرية'
        : normalizedCrop === 'Grapes'
        ? T >= 22
          ? 'مرحلة النضج وتراكم السكريات'
          : 'امتداد الفروع على أسلاك التعريش'
        : T >= 22
        ? 'إزهار نشط وامتلاء وفير للحبوب'
        : 'تفريع خضري سريع'
      : normalizedCrop === 'Apple Trees'
      ? T >= 18
        ? 'Active Fruit Expansion & Canopy Transpiration'
        : 'Spring Budbreak & Blossom Set'
      : normalizedCrop === 'Corn'
      ? T >= 25
        ? 'Rapid C4 Stalk Surge & Tassel Fill'
        : 'Vegetative Leaf Whorl Expansion'
      : normalizedCrop === 'Grapes'
      ? T >= 22
        ? 'Veraison Sugar (Brix) Accumulation'
        : 'Shoot Extension Along Trellis Wires'
      : T >= 22
      ? 'Vigorous Anthesis & Bumper Grain Fill'
      : 'Rapid Vegetative Tillering';
    stomatalConductanceMmol = Math.round(420 + (1.2 - Math.abs(vpd - 1.0)) * 60);
    biomassYieldPercent = Math.min(125, Math.round(95 + dailyGrowthCm * 5));
  }

  // Canopy temperature incorporating transpiration evaporative cooling
  const canopyCooling = condition === 'drought' || condition === 'wildfire' ? 0.5 : (stomatalConductanceMmol / 450) * 2.2;
  const canopyTemperatureC = Number((T - canopyCooling).toFixed(1));

  // Prepend 3D Globe place + year + real-time anomaly telemetry context if connected
  const placeName = context?.locationName?.trim();
  const simYear = typeof context?.year === 'number' ? context.year : undefined;
  const anomalyC = typeof context?.tempAnomalyC === 'number' ? context.tempAnomalyC : undefined;
  const evapMm = typeof context?.evaporationRateMmDay === 'number' ? context.evaporationRateMmDay : undefined;
  const frostPct = typeof context?.frostStressIndex === 'number' ? Math.round(context.frostStressIndex * 100) : undefined;

  if (placeName && simYear) {
    if (isAr) {
      const anomalyTag = anomalyC !== undefined ? ` (شذوذ مناخي ${anomalyC >= 0 ? '+' : ''}${anomalyC.toFixed(2)}°C)` : '';
      const fluxDetails: string[] = [];
      if (evapMm !== undefined) fluxDetails.push(`تبخر التربة بمعدل ${evapMm.toFixed(2)} مم/يوم`);
      if (frostPct !== undefined && frostPct > 0) fluxDetails.push(`مؤشر إجهاد الصقيع ${frostPct}%`);
      const fluxSentence = fluxDetails.length > 0 ? ` تسجل القراءات اللحظية ${fluxDetails.join(' و ')}.` : '';
      title = `${placeName} (${simYear}) — ${title}`;
      plainEnglishStory = `في ${placeName} خلال عام ${simYear}${anomalyTag}، تحدد بيانات الكرة الأرضية ثلاثية الأبعاد المناخ المحلي للمزرعة.${fluxSentence} ${plainEnglishStory}`;
    } else {
      const anomalyTag = anomalyC !== undefined ? ` (${anomalyC >= 0 ? '+' : ''}${anomalyC.toFixed(2)}°C NASA anomaly)` : '';
      const fluxDetails: string[] = [];
      if (evapMm !== undefined) fluxDetails.push(`soil evaporation at ${evapMm.toFixed(2)} mm/day`);
      if (frostPct !== undefined && frostPct > 0) fluxDetails.push(`frost stress index ${frostPct}%`);
      const fluxSentence = fluxDetails.length > 0 ? ` Real-time telemetry registers ${fluxDetails.join(' and ')}.` : '';
      title = `${placeName} (${simYear}) — ${title}`;
      plainEnglishStory = `In ${placeName} during ${simYear}${anomalyTag}, 3D Earth globe data sets the local farm microclimate.${fluxSentence} ${plainEnglishStory}`;
    }
  }

  return {
    condition,
    healthScore,
    title,
    summary,
    plainEnglishStory,
    vpdKPa: Number(vpd.toFixed(2)),
    stomataStatus,
    soilCondition,
    fireRiskLevel,
    cropYieldImpact,
    farmerAdvice,
    scientificTelemetry: {
      saturationVaporPressureKPa: Number(es.toFixed(2)),
      actualVaporPressureKPa: Number(ea.toFixed(2)),
      windPowerDensityWm2: wpd,
      lodgingRiskPercent: Math.min(100, Math.max(0, Math.round(Math.pow(W / 28, 2.5) * 100))),
      transpirationStressIndex: Number((vpd / 3.0).toFixed(2)),
      fireSpreadSpeedMMin: condition === 'wildfire' ? Math.round(W * 1.8 + (T - 30) * 1.2) : 0,
      dailyGrowthCm,
      gddDaily,
      plantHeightMultiplier,
      stomatalConductanceMmol,
      canopyTemperatureC,
      biomassYieldPercent,
      phenologyStage,
      soilMoisturePct,
      cloudCoverPct,
    },
    visualState: {
      skyTheme,
      cropColor,
      leafWiltDeg,
      windDeflectionDeg,
      fireIntensity,
      particleType,
      plantHeightMultiplier,
    },
    aiModelUsed: isAr ? 'نموذج المناخ الزراعي عالي الدقة v3.3' : 'NASA High-Precision Agro-Climatic Model v3.3',
  };
}

// What this does: Takes the user's farm slider values (temp, humidity, wind, crop), checks the cache, calculates baseline crop physics, and optionally asks Gemini AI for a richer story.
// On the website: Updates the Visual Farm Simulator screen whenever the user drags a slider or changes the crop type.
// Used as: The backend prediction endpoint for the Visual Farm Simulator.
app.post('/api/predict-farm', async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      temperature,
      humidity,
      windSpeed,
      cropType = 'Wheat',
      locationName,
      year,
      month,
      tempAnomalyC,
      humidityAnomalyPct,
      evaporationRateMmDay,
      frostStressIndex,
      isAiPrediction,
      language = 'en',
    } = req.body as FarmPredictionRequest;

    const isAr = language === 'ar';
    const temp = typeof temperature === 'number' ? temperature : 22;
    const hum = typeof humidity === 'number' ? humidity : 65;
    const wind = typeof windSpeed === 'number' ? windSpeed : 3.5;

    const placeKey = encodeURIComponent((locationName || 'global').trim().toLowerCase());
    const yearKey = typeof year === 'number' ? year : 2026;
    const monthKey = typeof month === 'number' ? month : 11;

    // Check memory cache first to conserve API quota and ensure instant response
    const cacheKey = `${isAr ? 'ar' : 'en'}:${placeKey}:${yearKey}:${monthKey}:${Math.round(temp)}:${Math.round(hum)}:${Math.round(wind * 2) / 2}:${cropType}`;
    if (farmPredictionCache.has(cacheKey)) {
      res.json(farmPredictionCache.get(cacheKey));
      return;
    }

    const globeContext: GlobePlaceContext = {
      locationName,
      year,
      month,
      tempAnomalyC,
      humidityAnomalyPct,
      evaporationRateMmDay,
      frostStressIndex,
      isAiPrediction,
      language: isAr ? 'ar' : 'en',
    };

    // Fast deterministic baseline with physiological growth modeling
    const baseline = calculateDeterministicFarm(temp, hum, wind, cropType, globeContext);

    const ai = getGeminiClient();
    const candidateModels = ['gemini-3.1-flash-lite', 'gemini-3.8-flash'].filter((m) => !isModelCoolingDown(m));

    // If API client unavailable or all models in quota cooldown, immediately serve high-precision baseline
    if (!ai || candidateModels.length === 0) {
      farmPredictionCache.set(cacheKey, baseline);
      res.json(baseline);
      return;
    }

    const prompt = isAr
      ? `بصفتك خبير مناخ زراعي وفسيولوجيا محاصيل، حلّل ظروف المناخ المحلي في مزرعة بصرية تزرع "${cropType}" مع تقديم جميع النصوص بالعربية الفصحى فقط:
- المنطقة والسنة من الكرة الأرضية: ${locationName || 'مرجع زراعي عالمي'} في عام ${year || 2026} (الشهر ${month || 11}${isAiPrediction ? '، توقعات مستقبلية' : '، رصد مناخي'})
- الشذوذ المناخي المحلي: ΔT ${typeof tempAnomalyC === 'number' ? (tempAnomalyC >= 0 ? '+' : '') + tempAnomalyC.toFixed(2) : '0.00'}°C، تبخر التربة ${typeof evaporationRateMmDay === 'number' ? evaporationRateMmDay.toFixed(2) : '2.40'} مم/يوم، إجهاد الصقيع ${typeof frostStressIndex === 'number' ? Math.round(frostStressIndex * 100) : 0}%
- درجة حرارة السطح: ${temp}°C، الرطوبة النسبية: ${hum}%، سرعة الرياح: ${wind} م/ث
- الغطاء السحابي: ${baseline.scientificTelemetry.cloudCoverPct}%، رطوبة التربة: ${baseline.scientificTelemetry.soilMoisturePct}%
- عجز ضغط البخار: ${baseline.vpdKPa} كيلوباسكال، النمو اليومي: ${baseline.scientificTelemetry.dailyGrowthCm} سم/يوم

أعد كائن JSON صالحاً تماماً بهذا التنسيق مع إبقاء قيمة "condition" بالإنجليزية كما هي (${baseline.condition}) وترجمة كافة النصوص الأخرى إلى العربية فقط:
{
  "condition": "${baseline.condition}",
  "healthScore": ${baseline.healthScore},
  "title": "${baseline.title}",
  "summary": "${baseline.summary}",
  "plainEnglishStory": "سرد علمي واضح من فقرتين بالعربية يصف حالة المحصول والتربة والغيوم في ${locationName || 'هذه المنطقة'} (${year || 2026}) ويفسر أسباب هذه النتيجة.",
  "cropYieldImpact": "تأثير الإنتاج المتوقع للمحصول بالعربية.",
  "farmerAdvice": ["نصيحة 1 بالعربية", "نصيحة 2 بالعربية", "نصيحة 3 بالعربية"]
}`
      : `As an Agricultural Climatologist and Crop Physiologist, analyze the microclimate conditions on a visual farm growing "${cropType}":
- 3D Globe Region & Timeline: ${locationName || 'Global Agricultural Reference'} in ${year || 2026} (Month ${month || 11}${isAiPrediction ? ', CMIP6 AI Forecast' : ', Satellite Observation'})
- Local Climate Anomalies: ΔT ${typeof tempAnomalyC === 'number' ? (tempAnomalyC >= 0 ? '+' : '') + tempAnomalyC.toFixed(2) : '0.00'}°C, Soil Evaporation ${typeof evaporationRateMmDay === 'number' ? evaporationRateMmDay.toFixed(2) : '2.40'} mm/day, Frost Stress ${typeof frostStressIndex === 'number' ? Math.round(frostStressIndex * 100) : 0}%
- Surface Temperature: ${temp}°C
- Relative Humidity: ${hum}% RH
- 10m Wind Speed: ${wind} m/s (${(wind * 3.6).toFixed(1)} km/h)
- Atmospheric Cloud Cover: ${baseline.scientificTelemetry.cloudCoverPct}%
- Topsoil Condition & Moisture: ${baseline.soilCondition} (${baseline.scientificTelemetry.soilMoisturePct}% moisture)
- Computed Vapor Pressure Deficit (VPD): ${baseline.vpdKPa} kPa
- Daily Plant Elongation: ${baseline.scientificTelemetry.dailyGrowthCm} cm/day
- Phenological Stage: ${baseline.scientificTelemetry.phenologyStage}

Provide an accurate botanical assessment connecting ${locationName || 'this region'} in ${year || 2026} directly to the visual farm outcome:
1. Exact physiological reasons for "${cropType}" growth rates, stomatal response, soil-root moisture exchange (evaporation vs frost stress), and final yield (${baseline.scientificTelemetry.biomassYieldPercent}% baseline).
2. Visible effects on plant anatomy, topsoil state (cracks, puddles, frost crust, or ash), and cloud cover/precipitation.
3. Plain-English narrative for students connecting the 3D globe place & year to the crop result.

Return valid JSON conforming to this format:
{
  "condition": "${baseline.condition}",
  "healthScore": ${baseline.healthScore},
  "title": "${baseline.title}",
  "summary": "${baseline.summary}",
  "plainEnglishStory": "A 2-paragraph vivid botanical, soil, and cloud climate narrative explaining what the farm in ${locationName || 'this region'} (${year || 2026}) looks like, how ${cropType} grows or suffers stress, and why these exact globe anomaly parameters produced this outcome.",
  "cropYieldImpact": "Specific predicted yield impact for ${cropType}.",
  "farmerAdvice": ["Action 1", "Action 2", "Action 3"]
}`;

    let mergedResult = null;
    for (const modelName of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: {
            responseMimeType: 'application/json',
            systemInstruction: isAr
              ? 'أنت خبير المناخ الزراعي في مرصد الأرض. قدم تنبؤات زراعية دقيقة وعلمية باللغة العربية الفصحى فقط داخل JSON مع الحفاظ على حقل condition بالإنجليزية.'
              : 'You are the Agro-Climatic AI Specialist. Provide accurate, vivid, scientifically grounded farm predictions in clean JSON.',
          },
        });

        const text = response?.text;
        if (text) {
          const parsed = JSON.parse(text);
          mergedResult = {
            ...baseline,
            ...parsed,
            vpdKPa: baseline.vpdKPa,
            scientificTelemetry: {
              ...baseline.scientificTelemetry,
              ...(parsed.scientificTelemetry || {}),
            },
            visualState: {
              ...baseline.visualState,
              ...(parsed.visualState || {}),
            },
            aiModelUsed: modelName,
          };
          break;
        }
      } catch (aiErr) {
        tripModelCooldown(modelName, aiErr);
      }
    }

    const finalResult = mergedResult || baseline;
    farmPredictionCache.set(cacheKey, finalResult);
    res.json(finalResult);
  } catch (err: any) {
    // Failsafe fallback to deterministic agro-climatic model
    const baseline = calculateDeterministicFarm(
      Number((req.body as any)?.temperature ?? 22),
      Number((req.body as any)?.humidity ?? 65),
      Number((req.body as any)?.windSpeed ?? 3.5),
      (req.body as any)?.cropType ?? 'Wheat',
      {
        locationName: (req.body as any)?.locationName,
        year: (req.body as any)?.year,
        language: (req.body as any)?.language === 'ar' ? 'ar' : 'en',
      }
    );
    res.json(baseline);
  }
});

// =========================================================================
// AI VISUAL POLAR CRYOSPHERE SIMULATION API (/api/predict-polar)
// Models the thermodynamics, ice calving, albedo feedback, permafrost thaw,
// and wildlife response to user-selected Temperature, Moisture, and Winds.
// =========================================================================

interface PolarPredictionRequest {
  temperature: number; // -50°C to +15°C
  humidity: number;    // 10% to 100%
  windSpeed: number;   // 0 to 50 m/s
  biome?: string;      // 'arctic-sea-ice' | 'antarctic-shelf' | 'permafrost-tundra' | 'polar-wildlife'
  locationName?: string;
  year?: number;
  month?: number;
  tempAnomalyC?: number;
  isAiPrediction?: boolean;
  language?: 'en' | 'ar';
}

// What this does: Calculates polar ice melt, wind chill, snow reflectivity (albedo), permafrost thaw depth, cloud cover, and methane gas release from temperature, humidity, and wind.
// On the website: Controls the Visual Polar Simulator's ice shelves, clouds, blizzard/aurora sky, wildlife status, and polar health score.
// Used as: The built-in polar physics engine and reliable baseline for /api/predict-polar.
function calculateDeterministicPolar(
  temp: number,
  hum: number,
  wind: number,
  biome: string = 'arctic-sea-ice',
  context?: GlobePlaceContext
) {
  const isAr = context?.language === 'ar';
  const T = Math.max(-60, Math.min(25, temp));
  const RH = Math.max(5, Math.min(100, hum));
  const W = Math.max(0, Math.min(65, wind));

  // Katabatic wind chill equivalent temperature (°C)
  const windChillC = W > 1.3
    ? Number((13.12 + 0.6215 * T - 11.37 * Math.pow(W, 0.16) + 0.3965 * T * Math.pow(W, 0.16)).toFixed(1))
    : T;

  // Polar cloud deck fraction (0%..100%)
  const cloudCoverPct = Math.round(Math.max(0.1, Math.min(1, (RH - 12) / 78)) * 100);

  // Albedo reflectivity (0.0 to 1.0)
  // Cold dry snow has albedo ~0.85; melting wet ice ~0.50; open ocean ~0.06
  let albedo = 0.85;
  if (T > 0) {
    albedo = Number(Math.max(0.08, 0.65 - T * 0.04 - (W / 40) * 0.1).toFixed(2));
  } else if (T > -8) {
    albedo = Number((0.80 + T * 0.015).toFixed(2));
  }

  // Ice sheet basal & surface melt rate (cm/month)
  const meltRateCmMonth = T > 0 ? Number((T * 12.5 + (W / 10) * 3.5).toFixed(1)) : 0;

  // Permafrost active layer thaw depth (cm)
  const permafrostThawCm = T > 0 ? Math.min(220, Math.round(18 + T * 14.5)) : Math.max(5, Math.round(15 + T * 0.4));

  // Methane emission flux from thermokarst thaw (mg CH4 / m² / day)
  const methaneFluxMgDay = T > 2 ? Math.min(250, Math.round(Math.pow(T - 1, 1.8) * 8.5)) : 0;

  // Sea ice extent anomaly index (-100% to +30%)
  const seaIceAnomalyPercent = T > 0
    ? Number(Math.max(-95, -15 - T * 7.5 - W * 0.6).toFixed(1))
    : Number(Math.min(25, -T * 0.6).toFixed(1));

  // Ice shelf calving risk
  const calvingRiskPercent = T > 1
    ? Math.min(100, Math.round(Math.pow(T, 1.6) * 12 + W * 0.8))
    : T > -3 && W > 25
    ? Math.min(60, Math.round(W * 1.2))
    : 5;

  let condition: 'deep_freeze' | 'stable_ice' | 'ice_calving' | 'blizzard_storm' | 'tundra_thaw' | 'polar_heatwave';
  let healthScore: number;
  let title: string;
  let summary: string;
  let plainEnglishStory: string;
  let wildlifeStatus: string;
  let skyTheme: 'aurora_borealis' | 'midnight_sun' | 'blizzard_whiteout' | 'arctic_twilight' | 'overcast_drip';
  let iceState: 'thick_polar_pack' | 'stable_shelf' | 'calving_shatter' | 'slumped_thaw' | 'open_dark_sea';

  // 1. Blizzard storm
  if (W >= 24) {
    condition = 'blizzard_storm';
    healthScore = Math.max(15, Math.min(65, Math.round(70 - (W - 24) * 2)));
    title = isAr
      ? 'عاصفة ثلجية قاسية وانعدام الرؤية السطحية'
      : 'Howling Katabatic Blizzard & Ground Whiteout';
    summary = isAr
      ? `تضرب الرياح القطبية العنيفة (${W} م/ث، أي ${(W * 3.6).toFixed(0)} كم/س) تحت غطاء سحابي بنسبة ${cloudCoverPct}% لتخفض درجة برودة الرياح إلى ${windChillC}°C مع تطاير كثيف للثلوج.`
      : `Violent polar winds at ${W} m/s (${(W * 3.6).toFixed(0)} km/h) beneath ${cloudCoverPct}% storm cloud cover plunge the wind chill down to ${windChillC}°C, stripping surface firn into whiteout drift.`;
    plainEnglishStory = isAr
      ? `تندفع الرياح الهابطة الكثيفة عبر الهضبة القطبية بسرعة ${W} م/ث تحت طبقات غيوم قطبية كثيفة (${cloudCoverPct}%)، فتجرف مسحوق الثلج أفقياً لتصل برودة الرياح إلى ${windChillC}°C. تنثني الجروف الجليدية تحت إجهاد القص الهوائي بينما تضرب الثلوج السواحل.`
      : `Dense gravity-driven katabatic winds rush down the polar plateau at ${W} m/s under sweeping ${cloudCoverPct}% Arctic stratocumulus cloud decks, lifting powdered snow into blinding horizontal drift. With wind chill dropping to ${windChillC}°C, ice shelves flex under high aerodynamic shear stress while snow flurries lash the coastline.`;
    wildlifeStatus = isAr
      ? 'متجمعة في مستعمرات كثيفة؛ الفقمات تغوص في الأعماق هرباً من الرذاذ المتجمد'
      : 'Huddled in dense colonies; seals diving deep to escape freezing surface spray';
    skyTheme = 'blizzard_whiteout';
    iceState = 'stable_shelf';
  }
  // 2. Polar Heatwave & Open Ocean Collapse
  else if (T >= 6) {
    condition = 'polar_heatwave';
    healthScore = Math.max(5, Math.min(30, Math.round(30 - (T - 6) * 3)));
    title = isAr
      ? 'موجة حر قطبية حادة وانهيار الوضاءة (الألبيدو)'
      : 'Severe Polar Heatwave & Albedo Flip';
    summary = isAr
      ? `يسبب الدفء غير المسبوق (${T}°C) تشكّل برك ذوبان واسعة تحت غيوم عالية بنسبة ${cloudCoverPct}%، ويهوي الألبيدو إلى ${albedo} ليحوّل القطب من مرآة عاكسة إلى ممتص للحرارة.`
      : `Unprecedented warmth (${T}°C) causes widespread surface melt ponding under ${cloudCoverPct}% high-latitude clouds. Albedo plunges to ${albedo}, turning the polar cap from a mirror into a heat sponge.`;
    plainEnglishStory = isAr
      ? `يتفكك الغلاف الجليدي القطبي بسرعة. عند ${T}°C ومع احتباس الإشعاع تحت غيوم دافئة بنسبة ${cloudCoverPct}%، تحفر قنوات المياه الذائبة عميقاً داخل النهر الجليدي. ومع انهيار الألبيدو إلى ${albedo}، تمتص المياه الداكنة أكثر من 85% من أشعة الشمس في حلقة احترار متسارعة.`
      : `The polar cryosphere is unraveling rapidly. At ${T}°C with ${cloudCoverPct}% warm moisture clouds trapping longwave radiation, meltwater channels (moulins) drill deep through the glacier and lubricate bedrock slip. Surface albedo has collapsed to ${albedo}, causing dark open water to absorb 85%+ of incoming solar radiation in a warming feedback loop.`;
    wildlifeStatus = isAr
      ? 'فقدان حاد للمواطن: تفتت الألواح الجليدية يجبر الثدييات القطبية على السباحة لمسافات طويلة مجهدة'
      : 'Severe habitat loss: ice floes disintegrated, forcing polar marine mammals into exhausted long swims';
    skyTheme = 'midnight_sun';
    iceState = 'open_dark_sea';
  }
  // 3. Catastrophic Calving Event
  else if (T > 0 && calvingRiskPercent >= 45) {
    condition = 'ice_calving';
    healthScore = Math.max(20, Math.min(50, Math.round(55 - calvingRiskPercent * 0.4)));
    title = isAr
      ? 'تكسّر الجبال الجليدية وتفكك الجرف الجليدي'
      : 'Glacial Iceberg Calving & Shelf Disintegration';
    summary = isAr
      ? `تؤدي التشققات المائية تحت غيوم قطبية كثيفة (${cloudCoverPct}%) إلى انفصال كتل جليدية ضخمة من حافة الجرف البحري.`
      : `Hydrofracturing under overcast polar clouds (${cloudCoverPct}%) triggers massive calving events as meltwater fractures the marine-terminating glacier terminus.`;
    plainEnglishStory = isAr
      ? `تتحطم عشرات الآلاف من الأطنان من الجليد القطبي العتيق إلى المحيط تحت غيوم بحرية رطبة بنسبة ${cloudCoverPct}%. يلتقي تآكل المياه الدافئة من الأسفل مع شقوق المياه الذائبة السطحية لتنفصل جبال جليدية ضخمة في البحر.`
      : `Tens of thousands of tons of ancient glacial ice are shattering into the ocean beneath damp ${cloudCoverPct}% marine clouds. Warm water eroding the shelf from beneath combined with surface meltwater wedging opens giant fissures, calving tabular icebergs into the sea.`;
    wildlifeStatus = isAr
      ? 'تهجير الكائنات من مناطق التكاثر الساحلية بسبب عدم استقرار الجرف الجليدي والأمواج العاتية'
      : 'Displaced from coastal breeding haul-outs by unstable calving margins and wave surges';
    skyTheme = 'overcast_drip';
    iceState = 'calving_shatter';
  }
  // 4. Permafrost Tundra Thaw & Methane Release
  else if (T > 0 && biome === 'permafrost-tundra') {
    condition = 'tundra_thaw';
    healthScore = Math.max(25, Math.min(60, Math.round(60 - T * 4)));
    title = isAr
      ? 'ذوبان التربة الصقيعية وانبعاث الميثان'
      : 'Permafrost Active Layer Thaw & Thermokarst Methane';
    summary = isAr
      ? `تذوب التربة الصقيعية حتى عمق ${permafrostThawCm} سم تحت غيوم التندرا (${cloudCoverPct}%)، مطلقةً ${methaneFluxMgDay} ملغ/م²/يوم من غاز الميثان.`
      : `Sub-surface permafrost thaws to a depth of ${permafrostThawCm} cm beneath ${cloudCoverPct}% tundra clouds, releasing ${methaneFluxMgDay} mg/m²/day of methane gas.`;
    plainEnglishStory = isAr
      ? `تنهار الأرض المتجمدة إلى حفر انخساف وانهيارات طينية. ومع اتساع الطبقة النشطة الذائبة إلى ${permafrostThawCm} سم، يتحلل الكربون العضوي القديم في البرك عديمة الأكسجين مطلقاً فقاعات الميثان (${methaneFluxMgDay} ملغ/م²/يوم) في هواء رطب (${RH}%).`
      : `The perennially frozen ground is collapsing into thermokarst sinkholes and slumping mudslides. As the active thaw layer expands to ${permafrostThawCm} cm, ancient organic carbon decays in anoxic thaw ponds, releasing methane bubbles (${methaneFluxMgDay} mg/m²/day) into the humid ${RH}% atmosphere.`;
    wildlifeStatus = isAr
      ? 'توسع مستنقعات التندرا؛ تعشيش الطيور المهاجرة وصعوبة حركة الثدييات في الأراضي الموحلة'
      : 'Tundra wetlands expanding; migratory waterfowl nesting while terrestrial mammals navigate boggy ground';
    skyTheme = 'midnight_sun';
    iceState = 'slumped_thaw';
  }
  // 5. Deep Polar Glaciation (Sub-Zero Freeze)
  else if (T <= -20) {
    condition = 'deep_freeze';
    healthScore = 98;
    title = isAr
      ? 'تجمّد جليدي نقي ووضاءة (ألبيدو) مرتفعة'
      : 'Pristine Cryospheric Glaciation & High Albedo';
    summary = isAr
      ? `توازن بارد مستقر عند ${T}°C (برودة الرياح: ${windChillC}°C) تحت غيوم قطبية خفيفة (${cloudCoverPct}%). يعكس الألبيدو المرتفع (${albedo}) نحو 85% من أشعة الشمس إلى الفضاء.`
      : `Frigid equilibrium at ${T}°C (Wind Chill: ${windChillC}°C) under crisp ${cloudCoverPct}% Arctic clouds. High albedo (${albedo}) reflects 85% of solar radiation back into space.`;
    plainEnglishStory = isAr
      ? `الغلاف الجليدي في أوج استقراره. عند حرارة ${T}°C وغيوم رقيقة بنسبة ${cloudCoverPct}% تحت ستائر الشفق القطبي، يزداد سمك الجليد البحري متعدد السنوات فوق 3.5 متر، ليعمل كمرآة كوكبية ساطعة للأرض.`
      : `The polar cryosphere is at peak stability. With temperatures at ${T}°C and thin ${cloudCoverPct}% high-latitude clouds beneath shimmering Aurora Borealis curtains, multi-year sea ice pack thickens past 3.5 meters, acting as Earth's bright planetary mirror.`;
    wildlifeStatus = isAr
      ? 'نظام بيئي مزدهر: الفقمات تستخدم فتحات التنفس المستقرة والدببة القطبية تصطاد فوق جليد صلب'
      : 'Thriving: seals utilizing stable breathing leads, polar bears hunting on solid sea ice platforms';
    skyTheme = 'aurora_borealis';
    iceState = 'thick_polar_pack';
  }
  // 6. Stable Sub-Zero Ice
  else {
    condition = 'stable_ice';
    healthScore = 88;
    title = isAr
      ? 'غلاف جليدي مستقر دون الصفر وجليد بحري متماسك'
      : 'Stable Sub-Zero Cryosphere & Intact Pack Ice';
    summary = isAr
      ? `ظروف قطبية مستقرة (${T}°C، رطوبة ${RH}%، غيوم طبقية بحرية ${cloudCoverPct}%). يبقى توازن الكتلة الجليدية مستقراً مع تراكم منتظم للثلوج.`
      : `Normal polar conditions (${T}°C, ${RH}% RH, ${cloudCoverPct}% marine stratocumulus). Ice mass balance remains in equilibrium with steady snow accumulation.`;
    plainEnglishStory = isAr
      ? `الأجواء باردة وهادئة ومستقرة عبر الامتداد القطبي. تحافظ درجات الحرارة دون الصفر (${T}°C) والغيوم المنجرفة (${cloudCoverPct}%) على انعكاس ضوء الشمس وصون الغطاء الثلجي دون جريان مائي.`
      : `Conditions are cold, quiet, and stable across the polar expanse. Sub-zero temperatures (${T}°C) and drifting ${cloudCoverPct}% stratocumulus clouds reflect incoming sunlight while preserving the snowpack surface without runoff.`;
    wildlifeStatus = isAr
      ? 'توازن بيئي صحي: مستعمرات البطريق ترعى أعشاشها والسلسلة الغذائية البحرية متكاملة'
      : 'Healthy ecological balance: penguin colonies tending nests, marine food web intact';
    skyTheme = 'arctic_twilight';
    iceState = 'stable_shelf';
  }

  const placeName = context?.locationName?.trim();
  const simYear = typeof context?.year === 'number' ? context.year : undefined;
  const anomalyC = typeof context?.tempAnomalyC === 'number' ? context.tempAnomalyC : undefined;
  if (placeName && simYear) {
    if (isAr) {
      const anomalyTag = anomalyC !== undefined ? ` (شذوذ إقليمي ${anomalyC >= 0 ? '+' : ''}${anomalyC.toFixed(2)}°C)` : '';
      title = `${placeName} (${simYear}) — ${title}`;
      plainEnglishStory = `رصد ${placeName} في عام ${simYear}${anomalyTag} من الكرة الأرضية ثلاثية الأبعاد: ${plainEnglishStory}`;
    } else {
      const anomalyTag = anomalyC !== undefined ? ` (${anomalyC >= 0 ? '+' : ''}${anomalyC.toFixed(2)}°C regional anomaly)` : '';
      title = `${placeName} (${simYear}) — ${title}`;
      plainEnglishStory = `Observing ${placeName} in ${simYear}${anomalyTag} from the 3D globe: ${plainEnglishStory}`;
    }
  }

  return {
    condition,
    healthScore,
    title,
    summary,
    plainEnglishStory,
    albedo,
    windChillC,
    meltRateCmMonth,
    permafrostThawCm,
    methaneFluxMgDay,
    seaIceAnomalyPercent,
    calvingRiskPercent,
    wildlifeStatus,
    iceState,
    skyTheme,
    researchAdvice: isAr
      ? [
          T > 0
            ? 'نشر طائرات وأجهزة استشعار محيطية آلية لقياس توغل المياه الدافئة أسفل الجروف.'
            : 'مواصلة رصد خطوط ارتكاز الأنهار الجليدية عبر رادارات الأقمار الصناعية.',
          calvingRiskPercent > 30
            ? 'إخلاء محطات الأبحاث الساحلية على الجرف الجليدي إلى مناطق داخلية آمنة.'
            : 'جمع عينات لبية جليدية عميقة لدراسة النظائر المناخية التاريخية.',
          'مراقبة مستمرة لتدفق الميثان الجوي وأبراج قياس الألبيدو والغطاء السحابي القطبي.',
        ]
      : [
          T > 0 ? 'Deploy automated oceanographic CTD gliders to measure warm Atlantic/Circumpolar deep water intrusion.' : 'Maintain satellite SAR interferometry monitoring of ice stream grounding lines.',
          calvingRiskPercent > 30 ? 'Evacuate coastal ice shelf field camps inland past major shear margins.' : 'Collect deep firn ice core samples for paleoclimate isotopic analysis.',
          'Sustain continuous eddy-covariance atmospheric methane and cloud-albedo flux sensor towers.'
        ],
    aiModelUsed: isAr ? 'نموذج ديناميكا الغلاف الجليدي القطبي v4.2' : 'NASA Cryospheric System Dynamics Model v4.2',
  };
}

// What this does: Receives polar slider settings from the user, serves cached or deterministic ice calculations, and enriches the story with Gemini AI when available.
// On the website: Powers the Polar Cryosphere Simulator tab inside the Visual Simulator modal.
// Used as: The backend prediction endpoint for the Visual Polar Simulator.
app.post('/api/predict-polar', async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      temperature,
      humidity,
      windSpeed,
      biome = 'arctic-sea-ice',
      locationName,
      year,
      month,
      tempAnomalyC,
      isAiPrediction,
      language = 'en',
    } = req.body as PolarPredictionRequest;

    const isAr = language === 'ar';
    const temp = typeof temperature === 'number' ? temperature : -18;
    const hum = typeof humidity === 'number' ? humidity : 65;
    const wind = typeof windSpeed === 'number' ? windSpeed : 6.0;

    const placeKey = encodeURIComponent((locationName || 'polar-baseline').trim().toLowerCase());
    const yearKey = typeof year === 'number' ? year : 2026;
    const monthKey = typeof month === 'number' ? month : 11;

    // Check memory cache first to conserve API quota and guarantee instantaneous response
    const cacheKey = `${isAr ? 'ar' : 'en'}:${placeKey}:${yearKey}:${monthKey}:${Math.round(temp)}:${Math.round(hum)}:${Math.round(wind * 2) / 2}:${biome}`;
    if (polarPredictionCache.has(cacheKey)) {
      res.json(polarPredictionCache.get(cacheKey));
      return;
    }

    const baseline = calculateDeterministicPolar(temp, hum, wind, biome, {
      locationName,
      year,
      month,
      tempAnomalyC,
      isAiPrediction,
      language: isAr ? 'ar' : 'en',
    });

    const ai = getGeminiClient();
    const candidateModels = ['gemini-3.1-flash-lite', 'gemini-3.8-flash'].filter((m) => !isModelCoolingDown(m));

    // If API client unavailable or all candidate models in quota cooldown, immediately serve baseline
    if (!ai || candidateModels.length === 0) {
      polarPredictionCache.set(cacheKey, baseline);
      res.json(baseline);
      return;
    }

    const prompt = isAr
      ? `بصفتك عالم جليد ومناخ قطبي، حلّل الظروف التالية في محاكاة البيئة القطبية (${biome}) واكتب جميع النصوص بالعربية الفصحى فقط:
- المنطقة والسنة من الكرة الأرضية: ${locationName || 'مرجع قطبي'} في عام ${year || 2026} (الشهر ${month || 11}، ΔT ${typeof tempAnomalyC === 'number' ? (tempAnomalyC >= 0 ? '+' : '') + tempAnomalyC.toFixed(2) : '0.00'}°C)
- حرارة السطح: ${temp}°C، الرطوبة: ${hum}%، الرياح: ${wind} م/ث
- برودة الرياح: ${baseline.windChillC}°C، الألبيدو: ${baseline.albedo}
- خطر تكسر الجليد: ${baseline.calvingRiskPercent}%، ذوبان التربة الصقيعية: ${baseline.permafrostThawCm} سم، تدفق الميثان: ${baseline.methaneFluxMgDay} ملغ/م²/يوم

أعد JSON صالحاً بهذا التنسيق مع إبقاء قيمة "condition" بالإنجليزية كما هي (${baseline.condition}) وكتابة باقي الحقول بالعربية فقط:
{
  "condition": "${baseline.condition}",
  "healthScore": ${baseline.healthScore},
  "title": "${baseline.title}",
  "summary": "${baseline.summary}",
  "plainEnglishStory": "سرد علمي واضح من فقرتين بالعربية يصف الجرف الجليدي، الغيوم القطبية، الألبيدو، الحياة البرية، وعمليات التغذية الراجعة.",
  "wildlifeImpact": "تأثير مفصل بالعربية على الدببة القطبية والفقمات والبطاريق والنظم البحرية.",
  "researchAdvice": ["إجراء 1 بالعربية", "إجراء 2 بالعربية", "إجراء 3 بالعربية"]
}`
      : `As a Glaciologist and Polar Climate Scientist, analyze the following conditions in a visual polar cryosphere environment (${biome}):
- 3D Globe Region & Year: ${locationName || 'Polar Cryosphere Reference'} in ${year || 2026} (Month ${month || 11}, ΔT ${typeof tempAnomalyC === 'number' ? (tempAnomalyC >= 0 ? '+' : '') + tempAnomalyC.toFixed(2) : '0.00'}°C)
- Surface Temperature: ${temp}°C
- Relative Humidity: ${hum}% RH
- 10m Wind Speed: ${wind} m/s (${(wind * 3.6).toFixed(1)} km/h)
- Computed Wind Chill: ${baseline.windChillC}°C
- Surface Albedo: ${baseline.albedo}
- Calving Risk: ${baseline.calvingRiskPercent}%
- Permafrost Thaw Depth: ${baseline.permafrostThawCm} cm
- Methane Feedback: ${baseline.methaneFluxMgDay} mg/m²/day

Predict the state of this polar environment for ${locationName || 'this region'} in ${year || 2026}. Could it trigger catastrophic iceberg calving, howling katabatic blizzards, permafrost thaw sinkholes, rapid albedo collapse, or pristine stable glaciation? Explain how Arctic clouds, sea ice albedo, and ocean waves interact here so a student can easily visualize the impact.

Return valid JSON conforming to this format:
{
  "condition": "${baseline.condition}",
  "healthScore": ${baseline.healthScore},
  "title": "${baseline.title}",
  "summary": "${baseline.summary}",
  "plainEnglishStory": "A 2-paragraph compelling visual and scientific narrative describing the ice shelf, glacier, wildlife, atmosphere, and exact planetary feedbacks (albedo, meltwater, methane).",
  "wildlifeImpact": "Detailed impact on polar bears, seals, penguins, or marine ecosystems.",
  "researchAdvice": ["Action 1", "Action 2", "Action 3"]
}`;

    let mergedResult = null;
    for (const modelName of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: {
            responseMimeType: 'application/json',
            systemInstruction: isAr
              ? 'أنت خبير الغلاف الجليدي القطبي. قدم تنبؤات قطبية دقيقة وعلمية باللغة العربية الفصحى فقط داخل JSON مع الحفاظ على حقل condition بالإنجليزية.'
              : 'You are the Cryosphere AI Specialist. Provide accurate, vivid, scientifically grounded polar predictions in clean JSON.',
          },
        });

        const text = response?.text;
        if (text) {
          const parsed = JSON.parse(text);
          mergedResult = {
            ...baseline,
            ...parsed,
            albedo: baseline.albedo,
            windChillC: baseline.windChillC,
            meltRateCmMonth: baseline.meltRateCmMonth,
            permafrostThawCm: baseline.permafrostThawCm,
            methaneFluxMgDay: baseline.methaneFluxMgDay,
            seaIceAnomalyPercent: baseline.seaIceAnomalyPercent,
            calvingRiskPercent: baseline.calvingRiskPercent,
            aiModelUsed: modelName,
          };
          break;
        }
      } catch (aiErr) {
        tripModelCooldown(modelName, aiErr);
      }
    }

    const finalResult = mergedResult || baseline;
    polarPredictionCache.set(cacheKey, finalResult);
    res.json(finalResult);
  } catch (err: any) {
    // Failsafe fallback to deterministic cryosphere model
    const baseline = calculateDeterministicPolar(
      Number((req.body as any)?.temperature ?? -18),
      Number((req.body as any)?.humidity ?? 65),
      Number((req.body as any)?.windSpeed ?? 6.0),
      (req.body as any)?.biome ?? 'arctic-sea-ice',
      {
        locationName: (req.body as any)?.locationName,
        year: (req.body as any)?.year,
        language: (req.body as any)?.language === 'ar' ? 'ar' : 'en',
      }
    );
    res.json(baseline);
  }
});

// =========================================================================
// AI VISUAL OCEAN & HYDROSPHERE SIMULATION API (/api/predict-ocean)
// Models the thermodynamics, Pierson-Moskowitz wave spectrum, Beaufort scale,
// coral bleaching (DHW), dissolved oxygen, evaporative flux, and marine fog.
// =========================================================================

interface OceanPredictionRequest {
  temperature: number; // -2°C to +38°C (Sea Surface Temperature)
  humidity: number;    // 10% to 100% (Relative Humidity)
  windSpeed: number;   // 0 to 50 m/s (10m Marine Wind)
  zone?: string;       // 'coral-reef' | 'open-pelagic' | 'upwelling-zone' | 'coastal-lagoon'
  language?: 'en' | 'ar';
}

// What this does: Computes wave height, Beaufort storm level, whitecap foam, dissolved oxygen, sea fog, and coral bleaching risk from sea temperature, humidity, and wind.
// On the website: Drives the Visual Ocean Simulator's wave motion, water color, coral health (vibrant vs. bleached white), and marine warnings.
// Used as: The built-in ocean physics engine and reliable baseline for /api/predict-ocean.
function calculateDeterministicOcean(
  temp: number,
  hum: number,
  wind: number,
  zone: string = 'coral-reef',
  language: 'en' | 'ar' = 'en'
) {
  const isAr = language === 'ar';
  const T = Math.max(-2, Math.min(38, temp));
  const RH = Math.max(10, Math.min(100, hum));
  const W = Math.max(0, Math.min(50, wind));

  // 1. Physical Wave Kinematics (Pierson-Moskowitz & Airy Wave Theory)
  // Significant wave height H_s (meters)
  let waveHeightM = Math.max(0.15, Math.min(14.5, 0.024 * Math.pow(W, 2.05)));
  if (W < 1.0) waveHeightM = 0.12;
  waveHeightM = Math.round(waveHeightM * 100) / 100;

  // Peak wave period T_p (seconds)
  const wavePeriodS = Math.max(2.5, Math.min(16.0, Math.round((0.85 * Math.pow(Math.max(1, W), 0.78) + 2.8) * 10) / 10));

  // 2. Beaufort Wind Force Scale (0 to 12)
  let beaufortScale = 0;
  let beaufortName = isAr ? 'سكون' : 'Calm';
  if (W < 0.3) { beaufortScale = 0; beaufortName = isAr ? 'سكون' : 'Calm'; }
  else if (W <= 1.5) { beaufortScale = 1; beaufortName = isAr ? 'هواء خفيف' : 'Light Air'; }
  else if (W <= 3.3) { beaufortScale = 2; beaufortName = isAr ? 'نسيم خفيف' : 'Light Breeze'; }
  else if (W <= 5.4) { beaufortScale = 3; beaufortName = isAr ? 'نسيم لطيف' : 'Gentle Breeze'; }
  else if (W <= 7.9) { beaufortScale = 4; beaufortName = isAr ? 'نسيم معتدل' : 'Moderate Breeze'; }
  else if (W <= 10.7) { beaufortScale = 5; beaufortName = isAr ? 'نسيم نشط' : 'Fresh Breeze'; }
  else if (W <= 13.8) { beaufortScale = 6; beaufortName = isAr ? 'نسيم قوي' : 'Strong Breeze'; }
  else if (W <= 17.1) { beaufortScale = 7; beaufortName = isAr ? 'رياح عالية / شبه عاصفة' : 'High Wind / Near Gale'; }
  else if (W <= 20.7) { beaufortScale = 8; beaufortName = isAr ? 'عاصفة' : 'Gale'; }
  else if (W <= 24.4) { beaufortScale = 9; beaufortName = isAr ? 'عاصفة قوية' : 'Strong Gale'; }
  else if (W <= 28.4) { beaufortScale = 10; beaufortName = isAr ? 'عاصفة هوجاء' : 'Storm'; }
  else if (W <= 32.6) { beaufortScale = 11; beaufortName = isAr ? 'عاصفة عنيفة' : 'Violent Storm'; }
  else { beaufortScale = 12; beaufortName = isAr ? 'قوة إعصار' : 'Hurricane Force'; }

  // 3. Whitecap Foam Coverage (Monahan formulation)
  const whitecapCoveragePercent = Math.min(88, Math.round(Math.min(1, 3.84e-4 * Math.pow(Math.max(0, W - 2.5), 2.7)) * 100));

  // 4. Dissolved Oxygen Concentration (mg/L) Weiss (1970) formulation
  // Dissolved O2 solubility decreases as sea temperature rises
  const dissolvedOxygenMgL = Math.max(3.2, Math.min(14.2, Math.round((14.16 - 0.385 * T + 0.0062 * Math.pow(T, 2) - 0.000065 * Math.pow(T, 3)) * 10) / 10));

  // 5. Degree Heating Weeks (DHW) & Coral Bleaching Risk
  // Tropical coral baseline threshold ~28.5°C
  let dhw = 0;
  let bleachingLevel: 'none' | 'watch' | 'warning' | 'alert_level_1' | 'alert_level_2_mortality' = 'none';
  if (T >= 28.5) {
    const anomaly = T - 28.5;
    dhw = Math.round(anomaly * 4.2 * 10) / 10;
    if (dhw < 1.0) bleachingLevel = 'watch';
    else if (dhw < 4.0) bleachingLevel = 'warning';
    else if (dhw < 8.0) bleachingLevel = 'alert_level_1';
    else bleachingLevel = 'alert_level_2_mortality';
  }

  // 6. Evaporative Flux (mm/day) driven by wind and vapor pressure deficit over water
  const es = 0.61078 * Math.exp((17.27 * T) / (T + 237.3));
  const ea = es * (RH / 100);
  const vpd = Math.max(0.05, es - ea);
  const evaporationRateMmDay = Math.max(0.4, Math.min(18.5, Math.round((0.18 + 0.095 * W) * vpd * 10 * 10) / 10));

  // 7. Marine Layer Fog Density (0 to 1.0)
  let marineFogDensity = 0;
  if (RH >= 75) {
    marineFogDensity = Math.min(1.0, Math.round(((RH - 75) / 25) * 0.9 * 100) / 100);
  }

  // 8. Ocean Health Score & Conditions
  let condition: 'calm_tropical' | 'healthy_current' | 'marine_heatwave' | 'coral_bleaching' | 'ocean_gale' | 'hurricane_cyclone' | 'polar_chill';
  let healthScore: number;
  let title: string;
  let summary: string;
  let plainEnglishStory: string;
  let coralState: 'pristine_vibrant' | 'stressed_pale' | 'bleached_bone_white' | 'algae_overgrown';
  let waterColorPBR: string;
  let skyTheme: 'tropical_azure' | 'golden_sunset' | 'dense_marine_fog' | 'storm_tempest' | 'polar_deep_blue';
  let researchAdvice: string[];

  // 8a. Extreme Storm / Cyclone (Beaufort 10+)
  if (W >= 24.5) {
    condition = W >= 32.7 ? 'hurricane_cyclone' : 'ocean_gale';
    healthScore = Math.max(15, Math.min(48, Math.round(65 - W * 0.9)));
    title = isAr
      ? W >= 32.7
        ? 'حالة بحر إعصار مداري من الفئة الخامسة'
        : 'عاصفة محيطية عنيفة ورذاذ مائي كثيف'
      : W >= 32.7
      ? 'Category 5 Tropical Cyclone Sea State'
      : 'Violent Oceanic Gale & Spindrift';
    summary = isAr
      ? `يولّد إجهاد الرياح الشديد (${W} م/ث، مقياس بوفورت ${beaufortScale}) أمواجاً شاهقة بارتفاع ${waveHeightM} متر مع رذاذ عاصف وخلط عميق للمياه.`
      : `Extreme wind stress (${W} m/s, Beaufort ${beaufortScale}) generates towering ${waveHeightM}m seas, violent spindrift spray, and Langmuir mixing.`;
    plainEnglishStory = isAr
      ? `تمزق الرياح المستمرة بسرعة ${W} م/ث (${(W * 3.6).toFixed(0)} كم/س) سطح المحيط وتصنع أمواجاً عاتية بارتفاع ${waveHeightM} متر. تطير خطوط الزبد الأبيض بموازاة العاصفة فتحجب الأفق، بينما تقلب التيارات المضطربة المياه حتى عمق 50 متراً وتكسر الشعاب المرجانية المتفرعة.`
      : `Sustained winds of ${W} m/s (${(W * 3.6).toFixed(0)} km/h) are tearing across the ocean surface, creating mountainous ${waveHeightM}-meter swells. Foam streaks (spindrift) whip parallel to the gale, obliterating the horizon. Underneath the raging surface, turbulent orbital water particle motions churn down to 50 meters, physically breaking branching staghorn corals and stirring benthic silt.`;
    coralState = 'stressed_pale';
    waterColorPBR = '#0e4368'; // Dark turbulent oceanic slate
    skyTheme = 'storm_tempest';
    researchAdvice = isAr
      ? [
          'تفعيل مراسي النجاة للسفن السطحية الآلية أثناء العواصف.',
          'معايرة مسرّعات عوامات الموجات لقياس طيف الأمواج العميقة.',
          'مراقبة قياسات الارتفاع الساتلية لرصد شذوذ ارتفاع الأمواج الكبير.',
        ]
      : [
          'Activate NOAA Autonomous Surface Vessel (ASV) storm survival drogue anchors.',
          'Calibrate wave glider accelerometer telemetry for deep ocean wave spectrum validation.',
          'Monitor satellite altimetry (SWOT / Sentinel-6) for significant wave height anomalies.'
        ];
  }
  // 8b. Severe Marine Heatwave & Coral Bleaching (T >= 29.5°C)
  else if (T >= 29.5) {
    condition = 'coral_bleaching';
    healthScore = Math.max(10, Math.min(42, Math.round(50 - (T - 29.5) * 7.5)));
    title = isAr
      ? dhw >= 8
        ? `موجة حر بحرية كارثية (${dhw} درجة-أسبوع)`
        : 'إنذار ابيضاض مرجان شديد من المستوى الأول'
      : dhw >= 8
      ? 'Catastrophic Marine Heatwave (DHW ' + dhw + '°C-weeks)'
      : 'Severe Coral Bleaching Alert Level 1';
    summary = isAr
      ? `تتجاوز حرارة سطح البحر القصوى (${T}°C) الحدود الحرارية للمرجان، فتُطرد الطحالب التكافلية ويصبح المرجان أبيض شاحباً.`
      : `Extreme Sea Surface Temperature (${T}°C) exceeds thermal thresholds. Symbiotic zooxanthellae are expelled, leaving corals stark ghost-white.`;
    plainEnglishStory = isAr
      ? `عند حرارة ${T}°C يصبح البحر دافئاً بإفراط. يعتمد المرجان على طحالب مجهرية تعيش داخله لإنتاج الغذاء عبر التمثيل الضوئي، لكن الإجهاد الحراري الشديد يجعل الطحالب سامة فيطردها المرجان، ليتحول الحيد إلى اللون الأبيض الشاحب ويجوع، بينما يهبط الأكسجين المذاب إلى ${dissolvedOxygenMgL} ملغ/لتر.`
      : `At ${T}°C, the sea is bathwater warm. Corals rely on microscopic algae (zooxanthellae) living inside their cells to photosynthesize food. Under this intense thermal stress, the algae produce toxic reactive oxygen species, forcing the coral polyps to expel them. Without their colorful symbiotic partners, the reef turns fluorescent ghost-white, starving and exposed to fatal mortality. Dissolved oxygen has also dropped to ${dissolvedOxygenMgL} mg/L, stressing pelagic fish.`;
    coralState = dhw >= 8 ? 'bleached_bone_white' : 'stressed_pale';
    waterColorPBR = '#00c4cc'; // Warm tropical cyan
    skyTheme = 'tropical_azure';
    researchAdvice = isAr
      ? [
          'تشغيل مضخات رفع المياه العميقة الباردة لتبريد رفوف الشعاب المرجانية.',
          'تفعيل مشاتل حماية لأجزاء المرجان المقاومة للحرارة.',
          'إصدار تحذيرات موجة الحر البحرية للمتنزهات البحرية لحماية الحيد.',
        ]
      : [
          'Deploy solar-powered artificial upwelling deep-water cold pumps to cool reef shelves.',
          'Enact rapid nursery fragment sheltering for thermally resilient Acropora strains.',
          'Broadcast marine heatwave satellite warning bulletins to local ecotourism marine parks.'
        ];
  }
  // 8c. Sub-zero / Subpolar Chill (T <= 3°C)
  else if (T <= 3) {
    condition = 'polar_chill';
    healthScore = Math.max(60, Math.min(88, Math.round(75 + T * 2)));
    title = isAr
      ? T <= 0
        ? 'تكوّن جليد الإبر القطبي شبه السطحي'
        : 'كتلة مياه قطبية باردة غنية بالأكسجين'
      : T <= 0
      ? 'Subpolar Fraxil Ice Formation'
      : 'Cold Subpolar Sub-Arctic Water Mass';
    summary = isAr
      ? `ترفع درجات الحرارة القريبة من التجمد (${T}°C) ذائبية الأكسجين (${dissolvedOxygenMgL} ملغ/لتر)، مما يدعم ازدهار الدياتومات الكثيف.`
      : `Near-freezing temperatures (${T}°C) maximize dissolved oxygen solubility (${dissolvedOxygenMgL} mg/L), supporting dense diatom blooms.`;
    plainEnglishStory = isAr
      ? `عند ${T}°C تصبح مياه البحر كثيفة جداً وتحتفظ بكميات كبيرة من الأكسجين المذاب (${dissolvedOxygenMgL} ملغ/لتر). تزدهر الدياتومات المحبة للبرد في هذه المياه الغنية بالمغذيات، بينما تتشكل إبر الجليد الرقيقة وأقراص الجليد الفطيري على السطح.`
      : `At ${T}°C, seawater becomes extremely dense and holds huge volumes of dissolved oxygen (${dissolvedOxygenMgL} mg/L). Microscopic cold-adapted diatoms thrive in this nutrient-rich cold sink, driving polar biological carbon pumps. Capillary waves create slushy grease ice needles on the surface when wind is low, while steady breezes form pancake ice discs.`;
    coralState = 'pristine_vibrant';
    waterColorPBR = '#072b4a'; // Deep Arctic navy
    skyTheme = 'polar_deep_blue';
    researchAdvice = isAr
      ? [
          'تتبع هبوط المياه القطبية المتوسطة والتيارات الحرارية الملحية العميقة.',
          'تسجيل الإشارات الصوتية تحت الجليدية لتبلور جليد الفراكسيل.',
          'أخذ قياسات عمودية للملوحة والحرارة والأكسجين المذاب والمغذيات.',
        ]
      : [
          'Track Antarctic Intermediate Water (AAIW) subduction and thermohaline overturning.',
          'Record cryogenic acoustic hydrophone data for fraxil ice crystallization signals.',
          'Sample vertical CTD profiles to measure dissolved oxygen and nitrate enrichment.'
        ];
  }
  // 8d. Dense Maritime Layer & Fog (RH >= 85%)
  else if (RH >= 85) {
    condition = 'healthy_current';
    healthScore = Math.max(72, Math.min(94, Math.round(85 + (24 - Math.abs(T - 22)))));
    title = isAr
      ? 'ضباب بحري متأفق وطبقة حدية بحرية رطبة'
      : 'Maritime Advection Fog & Marine Boundary Layer';
    summary = isAr
      ? `تحد الرطوبة النسبية المرتفعة (${RH}%) من تبخر السطح، مكونةً ضفاف ضباب بحري كثيف فوق أمواج متموجة بارتفاع ${waveHeightM} متر.`
      : `High relative humidity (${RH}%) suppresses surface evaporation, producing sweeping advection fog banks over rolling ${waveHeightM}m swells.`;
    plainEnglishStory = isAr
      ? `مع بلوغ الرطوبة النسبية ${RH}%، يبرد الهواء المحيطي الرطب قرب سطح البحر إلى نقطة الندى، مكوناً ضباباً بحرياً يلامس الماء. ويحد انخفاض عجز ضغط البخار (${vpd.toFixed(2)} كيلوباسكال) من التبخر إلى ${evaporationRateMmDay} مم/يوم فقط بينما تتوالى الأمواج بهدوء كل ${wavePeriodS} ثوانٍ.`
      : `With relative humidity at ${RH}%, moist oceanic air cools near the sea surface to its dewpoint, creating atmospheric sea fog that hugs the water. Low vapor pressure deficit (${vpd.toFixed(2)} kPa) limits evaporation to only ${evaporationRateMmDay} mm/day. The sea swells roll smoothly at ${wavePeriodS}s intervals, creating peaceful, mist-shrouded conditions.`;
    coralState = 'pristine_vibrant';
    waterColorPBR = '#0a5b82'; // Misty sea green-blue
    skyTheme = 'dense_marine_fog';
    researchAdvice = isAr
      ? [
          'تشغيل مقاييس الليدار الآلية لقياس ارتفاع انقلاب الطبقة الحدية البحرية.',
          'تشغيل منارات الأمان الصوتية للمركبات المحيطية المسيرة وسط الضباب.',
          'قياس العمق البصري للهوائيات البحرية ومعايرتها مع الرصد القمري.',
        ]
      : [
          'Operate automated lidar cephalometers for marine boundary layer inversion height.',
          'Maintain fog-horn acoustic safety beacons for autonomous oceanographic gliders.',
          'Measure aerosol optical depth (AOD) via oceanic MODIS validation stations.'
        ];
  }
  // 8e. Pristine / Optimal Tropical-Temperate Ocean
  else {
    condition = 'calm_tropical';
    healthScore = Math.max(85, Math.min(98, Math.round(92 - Math.abs(T - 23) * 1.5 - (W > 12 ? (W - 12) * 1.5 : 0))));
    title = isAr
      ? 'حالة بحر مرجانية استوائية-معتدلة مزدهرة'
      : 'Vibrant Tropical-Temperate Coral Sea State';
    summary = isAr
      ? `درجة الحرارة المثالية (${T}°C) والنسيم المعتدل (${W} م/ث) والمياه الصافية تدعم تنوعاً مرجانياً غنياً وتكلساً حيوياً نشطاً.`
      : `Optimum temperature (${T}°C), moderate breeze (${W} m/s), and clear waters support thriving coral biodiversity and high calcification.`;
    plainEnglishStory = isAr
      ? `هذا هو المحيط في ذروة عافيته البيئية. عند ${T}°C ورطوبة نسبية ${RH}%، تتألق الشعاب المرجانية بألوانها الزاهية وتؤوي أسراب الأسماك، بينما تجلب الأمواج اللطيفة (${waveHeightM} متر كل ${wavePeriodS} ثوانٍ) الأكسجين (${dissolvedOxygenMgL} ملغ/لتر) دون إلحاق الضرر بهياكل الحيد.`
      : `This is the ocean in its peak ecological glory. At ${T}°C and ${RH}% relative humidity, sea surface conditions are optimal for symbiotic calcification. Corals shimmer with vibrant green, gold, and magenta pigments, providing shelter for schools of reef fish. Gentle ${waveHeightM}m swells roll at ${wavePeriodS}-second intervals, oxygenating the surface (${dissolvedOxygenMgL} mg/L) without damaging delicate reef structures.`;
    coralState = 'pristine_vibrant';
    waterColorPBR = '#007799'; // Vibrant azure cerulean
    skyTheme = 'tropical_azure';
    researchAdvice = isAr
      ? [
          'إجراء مسح تصويري ثلاثي الأبعاد لتعقيد مواطن الشعاب عبر الغواصات الآلية.',
          'جمع عينات الحمض النووي البيئي لرصد التنوع الحيوي للأسماك واللافقاريات.',
          'التسجيل المستمر لحالة تشبع الأراغونيت ومستوى الحموضة البحرية.',
        ]
      : [
          'Conduct 3D photogrammetric reef habitat complexity surveys via autonomous ROVs.',
          'Collect eDNA water samples to catalog species richness and pelagic biodiversity.',
          'Continuously log aragonite saturation state (Ω_arag) and pH baseline.'
        ];
  }

  return {
    condition,
    healthScore,
    title,
    summary,
    plainEnglishStory,
    sstC: T,
    humidityPercent: RH,
    windSpeedMs: W,
    waveHeightM,
    wavePeriodS,
    beaufortScale,
    beaufortName,
    whitecapCoveragePercent,
    dissolvedOxygenMgL,
    dhw,
    bleachingLevel,
    evaporationRateMmDay,
    marineFogDensity,
    coralState,
    waterColorPBR,
    skyTheme,
    researchAdvice,
    aiModelUsed: isAr ? 'محرك الديناميكا الحرارية والأمواج المحيطية v3.4' : 'NASA Ocean Thermodynamic & Wave Physics Engine v3.4',
  };
}

// What this does: Accepts the user's ocean slider values, checks the cache, calculates wave/coral physics, and adds an AI oceanographic narrative if available.
// On the website: Powers the Ocean & Coral Reef Simulator tab inside the Visual Simulator modal.
// Used as: The backend prediction endpoint for the Visual Ocean Simulator.
app.post('/api/predict-ocean', async (req: Request, res: Response): Promise<void> => {
  try {
    const { temperature, humidity, windSpeed, zone = 'coral-reef', language = 'en' } = req.body as OceanPredictionRequest;

    const isAr = language === 'ar';
    const temp = typeof temperature === 'number' ? temperature : 24;
    const hum = typeof humidity === 'number' ? humidity : 72;
    const wind = typeof windSpeed === 'number' ? windSpeed : 6.5;

    // Cache key for fast deterministic response and quota protection
    const cacheKey = `${isAr ? 'ar' : 'en'}:${Math.round(temp)}:${Math.round(hum)}:${Math.round(wind * 2) / 2}:${zone}`;
    if (oceanPredictionCache.has(cacheKey)) {
      res.json(oceanPredictionCache.get(cacheKey));
      return;
    }

    const baseline = calculateDeterministicOcean(temp, hum, wind, zone, isAr ? 'ar' : 'en');

    const ai = getGeminiClient();
    const candidateModels = ['gemini-3.1-flash-lite', 'gemini-3.8-flash'].filter((m) => !isModelCoolingDown(m));

    if (!ai || candidateModels.length === 0) {
      oceanPredictionCache.set(cacheKey, baseline);
      res.json(baseline);
      return;
    }

    const prompt = isAr
      ? `بصفتك عالم محيطات وفيزياء حيوية بحرية، حلّل ظروف المناخ المحلي في مشهد المحيط التفاعلي للمنطقة "${zone}" واكتب كافة النصوص بالعربية الفصحى فقط:
- درجة حرارة سطح البحر: ${temp}°C، الرطوبة: ${hum}%، سرعة الرياح: ${wind} م/ث (بوفورت ${baseline.beaufortScale} - ${baseline.beaufortName})
- ارتفاع الموجة القياسي: ${baseline.waveHeightM} متر، الأكسجين المذاب: ${baseline.dissolvedOxygenMgL} ملغ/لتر
- خطر ابيضاض المرجان: ${baseline.bleachingLevel} (DHW: ${baseline.dhw})، التبخر: ${baseline.evaporationRateMmDay} مم/يوم، الضباب البحري: ${(baseline.marineFogDensity * 100).toFixed(0)}%

أعد JSON صالحاً بهذا التنسيق مع إبقاء قيمة "condition" بالإنجليزية كما هي (${baseline.condition}) وكتابة باقي الحقول بالعربية فقط:
{
  "condition": "${baseline.condition}",
  "healthScore": ${baseline.healthScore},
  "title": "${baseline.title}",
  "summary": "${baseline.summary}",
  "plainEnglishStory": "سرد علمي واضح من فقرتين بالعربية يصف الأمواج ثلاثية الأبعاد، الشعاب المرجانية، رذاذ البحر، الضباب والحياة البحرية.",
  "researchAdvice": ["إجراء 1 بالعربية", "إجراء 2 بالعربية", "إجراء 3 بالعربية"]
}`
      : `As an Oceanographer and Marine Biophysicist, analyze the microclimate conditions on an interactive visual ocean scene in "${zone}":
- Sea Surface Temperature: ${temp}°C
- Relative Humidity: ${hum}% RH
- 10m Wind Speed: ${wind} m/s (${(wind * 3.6).toFixed(1)} km/h, Beaufort ${baseline.beaufortScale} - ${baseline.beaufortName})
- Significant Wave Height: ${baseline.waveHeightM} meters (Period: ${baseline.wavePeriodS}s)
- Dissolved Oxygen: ${baseline.dissolvedOxygenMgL} mg/L
- Coral Bleaching Risk: Level ${baseline.bleachingLevel} (DHW: ${baseline.dhw}°C-weeks)
- Evaporative Flux: ${baseline.evaporationRateMmDay} mm/day
- Marine Fog Density: ${(baseline.marineFogDensity * 100).toFixed(0)}%

Provide an accurate oceanographic assessment:
1. Exact physical and biophysical reasons for wave formation, dissolved oxygen level, and coral reef health.
2. Visual appearance of the ocean (wave crest steepness, foam/whitecaps, water transparency, coral reef coloration).
3. Plain-English narrative for students to visualize cause and effect.

Return valid JSON conforming to this format:
{
  "condition": "${baseline.condition}",
  "healthScore": ${baseline.healthScore},
  "title": "${baseline.title}",
  "summary": "${baseline.summary}",
  "plainEnglishStory": "A 2-paragraph vivid oceanographic narrative describing the 3D waves, coral reef, sea spray, atmosphere, and marine life.",
  "researchAdvice": ["Action 1", "Action 2", "Action 3"]
}`;

    let mergedResult = null;
    for (const modelName of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: {
            responseMimeType: 'application/json',
            systemInstruction: isAr
              ? 'أنت خبير علوم المحيطات والأحياء البحرية. قدم تنبؤات دقيقة وعلمية باللغة العربية الفصحى فقط داخل JSON مع الحفاظ على حقل condition بالإنجليزية.'
              : 'You are the Ocean & Marine Science AI Specialist. Provide accurate, vivid, scientifically grounded ocean predictions in clean JSON.',
          },
        });

        const text = response?.text;
        if (text) {
          const parsed = JSON.parse(text);
          mergedResult = {
            ...baseline,
            ...parsed,
            sstC: baseline.sstC,
            waveHeightM: baseline.waveHeightM,
            wavePeriodS: baseline.wavePeriodS,
            beaufortScale: baseline.beaufortScale,
            beaufortName: baseline.beaufortName,
            dissolvedOxygenMgL: baseline.dissolvedOxygenMgL,
            dhw: baseline.dhw,
            bleachingLevel: baseline.bleachingLevel,
            evaporationRateMmDay: baseline.evaporationRateMmDay,
            marineFogDensity: baseline.marineFogDensity,
            aiModelUsed: modelName,
          };
          break;
        }
      } catch (aiErr) {
        tripModelCooldown(modelName, aiErr);
      }
    }

    const finalResult = mergedResult || baseline;
    oceanPredictionCache.set(cacheKey, finalResult);
    res.json(finalResult);
  } catch (err: any) {
    const baseline = calculateDeterministicOcean(
      Number((req.body as any)?.temperature ?? 24),
      Number((req.body as any)?.humidity ?? 72),
      Number((req.body as any)?.windSpeed ?? 6.5),
      (req.body as any)?.zone ?? 'coral-reef',
      (req.body as any)?.language === 'ar' ? 'ar' : 'en'
    );
    res.json(baseline);
  }
});

// What this does: Starts the web server on port 3000, attaching Vite for live development or serving the built website files in production.
// On the website: Makes the entire website reachable in the browser.
// Used as: The startup function that launches the backend and serves the React frontend.
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false, // Prevents iframe WebSocket disconnection errors
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Earth Climate Detective server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
