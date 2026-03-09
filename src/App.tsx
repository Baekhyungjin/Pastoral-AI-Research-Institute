import React, { useState, useRef, useEffect } from 'react';
import { 
  FileText, Upload, Mic, Video, RefreshCw, CheckCircle2, AlertCircle, 
  Loader2, ScanText, Clock, Download, Settings, Layers, Type, Zap, Check,
  MessageSquare, Volume2, Youtube, Heart, BookOpen, Briefcase, GraduationCap, 
  Users, Sparkles, Play, ArrowRight, Layout, ChevronRight, Eye, Copy, ClipboardCheck, Music
} from 'lucide-react';
import { GoogleGenAI, Modality, Type as SchemaType } from '@google/genai';

const PDF_JS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDF_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

declare global {
  interface Window {
    pdfjsLib: any;
  }
}

interface PageData {
  image: string;
  rawUrl: string;
  script: string;
  audioUrl: string | null;
  duration: number;
}

const App = () => {
  const [pages, setPages] = useState<PageData[]>([]); 
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false); 
  const [currentProcessingIndex, setCurrentProcessingIndex] = useState(-1);
  const [voice, setVoice] = useState('Kore');
  const [style, setStyle] = useState('sermon_summary');
  const [activeCategory, setActiveCategory] = useState('all');
  const [voiceSpeed, setVoiceSpeed] = useState('normal'); 
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(1); 

  // BGM States
  const [bgmFile, setBgmFile] = useState<File | null>(null);
  const [bgmUrl, setBgmUrl] = useState<string | null>(null);
  const [bgmVolume, setBgmVolume] = useState(0.15); // Default 15% volume

  const [metadata, setMetadata] = useState({ title: '', description: '', hashtags: '', message: '' });
  const [isGeneratingMeta, setIsGeneratingMeta] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const voices = [
    { id: 'Fenrir', name: '친절한 남성', sub: 'KIND AND FRIENDLY', gender: 'M' },
    { id: 'Zephyr', name: '밝은 여성', sub: 'BRIGHT AND CHEERFUL', gender: 'F' },
    { id: 'Aoede', name: '다정한 여성', sub: 'SWEET AND AFFECTIONATE', gender: 'F' },
    { id: 'Charon', name: '차분한 남성', sub: 'CALM AND STEADY', gender: 'M' },
    { id: 'Kore', name: '온화한 여성', sub: 'GENTLE AND WARM', gender: 'F' },
    { id: 'Iapetus', name: '신뢰감 있는 남성', sub: 'TRUSTWORTHY AND PROFESSIONAL', gender: 'M' }
  ];

  const categories = [
    { id: 'all', name: '전체', icon: <Sparkles size={14}/> },
    { id: 'business', name: '비즈니스/청지기', icon: <Briefcase size={14}/> },
    { id: 'marketing', name: '마케팅/전도', icon: <Zap size={14}/> },
    { id: 'creator', name: '크리에이터/증언', icon: <Youtube size={14}/> },
    { id: 'edu', name: '교육/양육', icon: <GraduationCap size={14}/> },
    { id: 'ministry', name: '목회/위로', icon: <Heart size={14}/> }
  ];

  const narrationStyles: Record<string, any[]> = {
    business: [
      { id: 'value_prop', name: '정직한 가치 제안', desc: '본질을 전달하며 진정성이 느껴지는 마케팅 문체입니다.', prompt: '신뢰감 있고 정직한 말투로 대화하듯 작성하세요.' },
      { id: 'steward_mission', name: '청지기 사명 선언', desc: '소명을 다짐하며 책임감과 신뢰를 주는 문체입니다.', prompt: '책임감 있게 진심을 담아 말하는 구어체로 작성하세요.' },
      { id: 'trust_partner', name: '신뢰의 파트너십', desc: '협력과 상생의 가치를 강조하며 확신에 찬 문체입니다.', prompt: '다정한 격려와 확신의 말투로 작성하세요.' },
      { id: 'sustainable', name: '지속 가능한 비전', desc: '미래 지향적인 가치와 비전을 논리적으로 설명합니다.', prompt: '생동감 있는 비전 중심의 말투로 작성하세요.' }
    ],
    marketing: [
      { id: 'gospel_msg', name: '복음 전도 메시지', desc: '기쁜 소식을 현대적으로 재해석하여 따뜻하게 다가가는 문체입니다.', prompt: '일상적이고 포근한 위로의 구어체로 작성하세요.' },
      { id: 'mission_funding', name: '선교 펀딩 스토리', desc: '사역의 필요성을 공유하며 결단을 이끌어내는 문체입니다.', prompt: '호소력 있고 진솔한 다정한 말투로 작성하세요.' },
      { id: 'christian_brand', name: '크리스천 브랜드 서사', desc: '브랜드에 담긴 신앙적 철학을 세련된 언어로 표현합니다.', prompt: '세련되면서도 친근하게 스토리텔링으로 작성하세요.' },
      { id: 'welcome_new', name: '새신자 환영 인사', desc: '낯선 공간에서의 긴장을 풀어주는 따뜻한 문체입니다.', prompt: '부드럽고 따뜻한 환영 인사의 말투로 작성하세요.' }
    ],
    creator: [
      { id: 'youtube_info', name: '유튜브 정보 전달', desc: '시청자의 시선을 끄는 몰입감 있는 현대적 문체입니다.', prompt: '생동감 넘치는 유튜브 소통형 구어체로 작성하세요.' },
      { id: 'life_testimony', name: '삶의 간증 서사', desc: '진솔한 경험을 바탕으로 공감을 이끌어내는 문체입니다.', prompt: '친구에게 들려주듯 진실한 말투로 작성하세요.' },
      { id: 'daily_vlog', name: '일상 묵상 브이로그', desc: '일상 속의 은혜를 발견하는 편안하고 친근한 말투입니다.', prompt: '여유로운 일상의 대화 톤으로 작성하세요.' },
      { id: 'short_meditation', name: '1분 쇼츠 묵상', desc: '짧고 강렬한 문장으로 깊은 울림을 주는 요약형 문체입니다.', prompt: '임팩트 있는 정제된 구어체 문장으로 작성하세요.' }
    ],
    edu: [
      { id: 'bible_study', name: '강의/성경 공부', desc: '학습자의 이해를 돕는 논리적이고 친절한 문체입니다.', prompt: '함께 배우는 선생님처럼 친절하게 설명하세요.' },
      { id: 'new_believer_guide', name: '정착 가이드', desc: '차근차근 안내하며 신뢰감을 주는 매뉴얼 문체입니다.', prompt: '조곤조곤 친절하게 설명하는 말투를 사용하세요.' },
      { id: 'child_bible', name: '어린이 성경 동화', desc: '아이들의 눈높이에 맞춘 쉽고 재미있는 표현을 사용합니다.', prompt: '생생하고 다정한 구연동화 말투로 작성하세요.' },
      { id: 'community_manual', name: '공동체 에티켓', desc: '따뜻한 마음이 담긴 부드러운 권면의 문체입니다.', prompt: '배려가 담긴 따뜻한 조언의 말투로 작성하세요.' }
    ],
    ministry: [
      { id: 'sermon_summary', name: '설교 해설 및 요약', desc: '핵심 가치를 탐구하는 깊이 있는 울림의 문체입니다.', prompt: '깊은 내용을 쉽게 풀어서 설명하는 구어체로 작성하세요.' },
      { id: 'comfort_letter', name: '따뜻한 위로의 편지', desc: '지친 마음을 보듬는 보편적인 위로의 문체입니다.', prompt: '토닥여주는 듯한 부드러운 위로의 말투로 작성하세요.' },
      { id: 'healing_prayer', name: '치유와 회복의 기도', desc: '평온한 호흡으로 영적인 안식을 주는 문체입니다.', prompt: '영혼을 어루만지는 명상적인 말투로 작성하세요.' },
      { id: 'bible_reading', name: '성경 낭독', desc: '말씀의 권위를 유지하며 경건하게 낭독하는 문체입니다.', prompt: '편안하고 정제된 경건한 낭독 톤으로 작성하세요.' }
    ]
  };

  const getAllStyles = () => {
    if (activeCategory === 'all') return Object.values(narrationStyles).flat();
    return narrationStyles[activeCategory] || [];
  };

  useEffect(() => {
    const scriptTag = document.createElement('script');
    scriptTag.src = PDF_JS_URL;
    scriptTag.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER_URL; };
    document.head.appendChild(scriptTag);
  }, []);

  const createWavHeader = (dataLength: number, sampleRate: number) => {
    const buffer = new ArrayBuffer(44);
    const view = new DataView(buffer);
    const writeString = (offset: number, string: string) => { for (let i = 0; i < string.length; i++) view.setUint8(offset + i, string.charCodeAt(i)); };
    writeString(0, 'RIFF'); view.setUint32(4, 36 + dataLength, true); writeString(8, 'WAVE'); writeString(12, 'fmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); writeString(36, 'data');
    view.setUint32(40, dataLength, true);
    return buffer;
  };

  const handleVoicePreview = async () => {
    if (isPreviewing) return;
    setIsPreviewing(true);
    setError(null);
    const allStylesArray = Object.values(narrationStyles).flat();
    const styleObj = allStylesArray.find(s => s.id === style);
    const styleName = styleObj?.name || "선택된 스타일";
    const previewText = `안녕하세요, 선택하신 ${styleName} 스타일에 어울리는 목소리로 나레이션을 준비하겠습니다.`;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: previewText,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice }
            }
          }
        }
      });
      
      const audioPart = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (audioPart) {
        let sampleRate = 24000;
        if (audioPart.mimeType && audioPart.mimeType.includes('rate=')) {
           sampleRate = parseInt(audioPart.mimeType.split('rate=')[1]) || 24000;
        }
        const binaryString = atob(audioPart.data);
        const bytes = new Uint8Array(binaryString.length);
        for (let k = 0; k < binaryString.length; k++) bytes[k] = binaryString.charCodeAt(k);
        const header = createWavHeader(bytes.length, sampleRate);
        const blob = new Blob([header, bytes], { type: 'audio/wav' });
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        const speedVal = voiceSpeed === 'slow' ? 0.8 : voiceSpeed === 'fast' ? 1.2 : 1.0;
        audio.playbackRate = speedVal;
        audio.play();
      }
    } catch (err) { 
      console.error(err);
      setError("목소리 미리보기를 생성하지 못했습니다."); 
    } finally { 
      setIsPreviewing(false); 
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || file.type !== 'application/pdf') return;
    setIsProcessing(true);
    setError(null);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const numPages = pdf.numPages; 
      const newPages: PageData[] = [];
      for (let i = 1; i <= numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        await page.render({ canvasContext: ctx, viewport }).promise;
        newPages.push({
          image: canvas.toDataURL('image/png').split(',')[1],
          rawUrl: canvas.toDataURL('image/png'),
          script: "", audioUrl: null, duration: 0
        });
      }
      setPages(newPages);
      setStep(3);
      processAllPagesOCR(newPages);
    } catch (err) { 
      console.error(err);
      setError("PDF 처리 중 오류 발생"); 
    } finally { 
      setIsProcessing(false); 
    }
  };

  const handleBgmUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith('audio/')) {
      setBgmFile(file);
      setBgmUrl(URL.createObjectURL(file));
    }
  };

  const processAllPagesOCR = async (targetPages: PageData[]) => {
    setIsProcessing(true);
    let updatedPages = [...targetPages];
    let contextHistory = ""; 
    const allStylesArray = Object.values(narrationStyles).flat();
    const styleObj = allStylesArray.find(s => s.id === style);
    const stylePrompt = styleObj?.prompt || "";

    for (let i = 0; i < updatedPages.length; i++) {
      setCurrentProcessingIndex(i);
      try {
        const prompt = `너는 최고의 비디오 작가이자 나레이터야. 이 PDF 페이지의 내용을 분석해서 아주 '자연스럽고 매끄러운 구어체' 대본을 써줘.
가이드라인:
1. 말투: 다정하게 이야기를 들려주는 말투 (~해요, ~보세요 등 부드러운 종결어미).
2. 분량: 한글 기준 반드시 130자 이내.
3. 흐름: 이전 이야기(${contextHistory})와 이어지도록 맥락 연결. '페이지/슬라이드' 단어 금지.
4. 스타일: ${stylePrompt}
5. 출력: 오직 본문 텍스트만.`;

        const response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: [
            {
              role: "user",
              parts: [
                { text: prompt },
                { inlineData: { mimeType: "image/png", data: updatedPages[i].image } }
              ]
            }
          ]
        });
        
        const pageText = response.text || "";
        updatedPages[i].script = pageText.trim();
        contextHistory = pageText.slice(-40); 
        setPages([...updatedPages]);
      } catch (err) { 
        console.error(`P${i+1} OCR Error`, err); 
      }
    }
    setIsProcessing(false);
    setCurrentProcessingIndex(-1);
  };

  const autoSummarizePage = async (index: number) => {
    const targetPage = pages[index];
    if (!targetPage.script) return;
    setCurrentProcessingIndex(index);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `다음 내용을 더 핵심만 남겨서 자연스러운 구어체로 **100자 이내**로 줄여줘:\n\n${targetPage.script}`
      });
      const summarized = response.text || targetPage.script;
      const newPages = [...pages];
      newPages[index].script = summarized.trim();
      newPages[index].audioUrl = null;
      setPages(newPages);
    } catch (err) { 
      console.error(err);
      setError("요약 실패"); 
    } finally { 
      setCurrentProcessingIndex(-1); 
    }
  };

  const generateAllAudio = async () => {
    const tooLong = pages.findIndex(p => p.script.length > 250);
    if (tooLong !== -1) {
      setError(`${tooLong + 1}페이지 대본이 너무 깁니다. 250자 이하로 줄여주세요.`);
      return;
    }
    setIsProcessing(true);
    setError(null);
    let updatedPages = [...pages];
    
    for (let i = 0; i < updatedPages.length; i++) {
      if (!updatedPages[i].script || updatedPages[i].audioUrl) continue;
      
      if (i > 0) await new Promise(res => setTimeout(res, 1000));

      setCurrentProcessingIndex(i);
      try {
        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash-preview-tts",
          contents: updatedPages[i].script,
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: voice }
              }
            }
          }
        });
        
        const audioPart = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
        
        if (audioPart) {
          let sampleRate = 24000;
          if (audioPart.mimeType && audioPart.mimeType.includes('rate=')) {
             sampleRate = parseInt(audioPart.mimeType.split('rate=')[1]) || 24000;
          }
          
          const binaryString = atob(audioPart.data);
          const bytes = new Uint8Array(binaryString.length);
          for (let k = 0; k < binaryString.length; k++) bytes[k] = binaryString.charCodeAt(k);
          
          const header = createWavHeader(bytes.length, sampleRate);
          const blob = new Blob([header, bytes], { type: 'audio/wav' });
          const url = URL.createObjectURL(blob);
          
          const tempAudio = new Audio(url);
          await Promise.race([
            new Promise(res => { 
              tempAudio.onloadedmetadata = res;
              tempAudio.onerror = res; 
            }),
            new Promise(res => setTimeout(res, 3000))
          ]);
          
          updatedPages[i].audioUrl = url;
          updatedPages[i].duration = tempAudio.duration || (updatedPages[i].script.length / 4);
          setPages([...updatedPages]);
        }
      } catch (err) { 
        console.error(err);
        setError("음성 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요."); 
        break; 
      }
    }
    setIsProcessing(false);
    setCurrentProcessingIndex(-1);
  };

  const wrapSubtitleText = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number) => {
    if (!text) return [];
    const words = text.split(' ');
    const lines = [];
    let currentLine = '';
    for (let n = 0; n < words.length; n++) {
      const testLine = currentLine + (currentLine ? ' ' : '') + words[n];
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && n > 0) {
        lines.push(currentLine.trim());
        currentLine = words[n];
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine.trim());
    return lines;
  };

  const generateVideoMetadata = async () => {
    setIsGeneratingMeta(true);
    const fullScript = pages.map(p => p.script).join('\n');

    const systemPrompt = `교회와 신앙 콘텐츠 전문 전략가로서 영상 배포 정보를 작성해줘. JSON 형식(title, description, hashtags, message)으로 출력해. 제목은 시선을 끌게, 설명은 묵상 질문 포함, 해시태그는 5~7개, 메시지는 카톡용 다정한 말투로 작성해.`;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `대본: \n${fullScript}`,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: {
            type: SchemaType.OBJECT,
            properties: {
              title: { type: SchemaType.STRING },
              description: { type: SchemaType.STRING },
              hashtags: { type: SchemaType.STRING },
              message: { type: SchemaType.STRING }
            }
          }
        }
      });
      
      const data = JSON.parse(response.text || "{}");
      setMetadata(data);
    } catch (err) { 
      console.error("Meta Error", err); 
    } finally { 
      setIsGeneratingMeta(false); 
    }
  };

  const renderFinalVideo = async () => {
    if (pages.some(p => !p.audioUrl)) return;
    setIsRendering(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const stream = canvas.captureStream(30);
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const dest = audioCtx.createMediaStreamDestination();
    const combined = new MediaStream([...stream.getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const recorder = new MediaRecorder(combined, { mimeType: 'video/webm;codecs=vp9' });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => {
      setVideoUrl(URL.createObjectURL(new Blob(chunks, { type: 'video/webm' })));
      setIsRendering(false);
      setStep(4);
      generateVideoMetadata();
    };
    recorder.start();

    const speedVal = voiceSpeed === 'slow' ? 0.8 : voiceSpeed === 'fast' ? 1.2 : 1.0;
    const dissolveDuration = 0.5;

    // BGM Audio Setup
    let bgmAudio: HTMLAudioElement | null = null;
    let bgmSource: MediaElementAudioSourceNode | null = null;
    let bgmGainNode: GainNode | null = null;

    if (bgmUrl) {
      try {
        bgmAudio = new Audio(bgmUrl);
        bgmAudio.loop = true;
        await Promise.race([
          new Promise((res) => {
            if (bgmAudio) {
              bgmAudio.oncanplaythrough = res;
              bgmAudio.onerror = res;
            }
          }),
          new Promise(res => setTimeout(res, 2000))
        ]);
        bgmSource = audioCtx.createMediaElementSource(bgmAudio);
        bgmGainNode = audioCtx.createGain();
        bgmGainNode.gain.value = bgmVolume; // Apply BGM volume
        bgmSource.connect(bgmGainNode);
        bgmGainNode.connect(dest); // Connect to Video Stream
        bgmGainNode.connect(audioCtx.destination); // Connect to Speakers
        bgmAudio.play().catch(e => console.error("BGM Play Error:", e));
      } catch (err) {
        console.error("BGM Initialization Error", err);
      }
    }

    const effectsList = ['zoom-in', 'pan-right', 'zoom-out', 'pan-left', 'pan-up', 'pan-down'];

    const imageObjects = await Promise.all(pages.map(page => {
      return new Promise<HTMLImageElement>(resolve => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.src = page.rawUrl;
      });
    }));

    for (let i = 0; i < pages.length; i++) {
      setCurrentProcessingIndex(i);
      const page = pages[i];
      if (!page.audioUrl) continue;
      const audio = new Audio(page.audioUrl);
      audio.playbackRate = speedVal;
      const source = audioCtx.createMediaElementSource(audio);
      source.connect(dest); source.connect(audioCtx.destination);
      const currentImg = imageObjects[i];
      const prevImg = i > 0 ? imageObjects[i-1] : null;

      const currentEffect = effectsList[i % effectsList.length];
      const prevEffect = i > 0 ? effectsList[(i - 1) % effectsList.length] : null;

      ctx.font = "bold 33px sans-serif"; 
      const maxWidth = canvas.width - 160;
      const wrappedLines = wrapSubtitleText(ctx, page.script, maxWidth);
      const totalChars = page.script.replace(/\s/g, '').length || 1;
      let cumulativeChars = 0;
      const lineEndings = wrappedLines.map(line => {
        cumulativeChars += line.replace(/\s/g, '').length;
        return cumulativeChars / totalChars;
      });

      await audio.play();
      await new Promise<void>(resolve => {
        const draw = () => {
          const currentTime = audio.currentTime;
          const progress = currentTime / audio.duration;
          
          ctx.fillStyle = "#000"; ctx.fillRect(0, 0, canvas.width, canvas.height);
          
          const drawImageWithEffect = (img: HTMLImageElement, alpha: number, effectType: string | null, prog: number) => {
            ctx.save();
            ctx.globalAlpha = alpha;
            
            const baseScale = Math.min(canvas.width / img.width, canvas.height / img.height);
            const drawW = img.width * baseScale;
            const drawH = img.height * baseScale;

            const intensity = 0.05; 
            let scale = 1.0;
            let tx = 0;
            let ty = 0;

            switch(effectType) {
              case 'zoom-in': scale = 1.0 + (intensity * prog); break;
              case 'zoom-out': scale = 1.0 + intensity - (intensity * prog); break;
              case 'pan-right': scale = 1.0 + intensity; tx = (prog - 0.5) * intensity * drawW; break;
              case 'pan-left': scale = 1.0 + intensity; tx = (0.5 - prog) * intensity * drawW; break;
              case 'pan-up': scale = 1.0 + intensity; ty = (prog - 0.5) * intensity * drawH; break;
              case 'pan-down': scale = 1.0 + intensity; ty = (0.5 - prog) * intensity * drawH; break;
              default: scale = 1.0 + (intensity * prog);
            }

            ctx.translate(canvas.width / 2, canvas.height / 2);
            ctx.translate(tx, ty);
            ctx.scale(scale, scale);
            ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
            ctx.restore();
          };

          if (i > 0 && currentTime < dissolveDuration && prevImg) {
            drawImageWithEffect(prevImg, 1.0, prevEffect, 1.0);
            drawImageWithEffect(currentImg, currentTime / dissolveDuration, currentEffect, progress);
          } else { 
            drawImageWithEffect(currentImg, 1.0, currentEffect, progress); 
          }
          
          ctx.font = "bold 33px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.shadowColor = "rgba(0, 0, 0, 1.0)";
          ctx.shadowBlur = 12; 
          ctx.shadowOffsetX = 3; 
          ctx.shadowOffsetY = 3;
          ctx.fillStyle = "#ffffff";
          
          let currentLineIdx = 0;
          for (let j = 0; j < lineEndings.length; j++) {
            if (progress <= lineEndings[j]) { currentLineIdx = j; break; }
            currentLineIdx = lineEndings.length - 1;
          }

          if (currentTime < dissolveDuration) ctx.globalAlpha = currentTime / dissolveDuration;
          const currentText = wrappedLines[currentLineIdx] || "";
          ctx.fillText(currentText, canvas.width / 2, canvas.height - 70);
          ctx.globalAlpha = 1.0;
          ctx.shadowColor = "transparent";
          
          if (!audio.ended && recorder.state !== 'inactive') {
            requestAnimationFrame(draw);
          } else {
            resolve();
          }
        };
        draw();
      });
      source.disconnect();
    }
    
    // Stop BGM
    if (bgmAudio) {
      bgmAudio.pause();
      if (bgmSource) bgmSource.disconnect();
    }
    
    recorder.stop();
    setCurrentProcessingIndex(-1);
  };

  const copyToClipboard = (text: string, id: string) => {
    const el = document.createElement('textarea');
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const StepIndicator = ({ current }: { current: number }) => (
    <div className="flex items-center justify-between max-w-2xl mx-auto mb-16 relative px-4">
      <div className="absolute top-5 left-8 right-8 h-0.5 bg-slate-100 -z-10" />
      {[
        { n: '스타일', i: <Settings size={18}/> },
        { n: '분석', i: <ScanText size={18}/> },
        { n: '음성', i: <Volume2 size={18}/> },
        { n: '완성', i: <Video size={18}/> }
      ].map((s, i) => (
        <div key={i} className="flex flex-col items-center gap-3">
          <div className={`w-11 h-11 rounded-full flex items-center justify-center transition-all ${
            current === i + 1 ? 'bg-indigo-600 text-white shadow-xl ring-4 ring-indigo-50 scale-110' : 
            current > i + 1 ? 'bg-emerald-500 text-white' : 'bg-white border-2 border-slate-100 text-slate-300'
          }`}>
            {current > i + 1 ? <Check size={20} /> : s.i}
          </div>
          <span className={`text-[10px] font-black uppercase tracking-tight ${current === i + 1 ? 'text-slate-900' : 'text-slate-300'}`}>
            {s.n}
          </span>
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-white text-slate-900 pb-12 font-sans tracking-tight flex flex-col">
      <div className="max-w-6xl mx-auto px-6 pt-12 flex-grow w-full text-center">
        <header className="mb-16">
          <h1 className="text-3xl font-black mb-2 tracking-tighter uppercase">슬라이드 영상 스튜디오</h1>
          <p className="text-slate-400 font-medium italic">"목적에 최적화된 목소리와 세련된 문체로 영상을 완성합니다."</p>
        </header>

        <StepIndicator current={step} />

        <div className="max-w-5xl mx-auto text-left">
          {step === 1 && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-12">
              <section>
                <div className="flex items-center gap-2 mb-8 border-l-4 border-indigo-600 pl-4">
                  <Settings className="text-indigo-600" size={20} />
                  <h2 className="text-xl font-black tracking-tight">나레이션 스타일 설정</h2>
                </div>
                <div className="flex flex-wrap gap-2 mb-8">
                  {categories.map(c => (
                    <button key={c.id} onClick={() => setActiveCategory(c.id)} className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-all ${activeCategory === c.id ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'}`}>
                      {c.icon} {c.name}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
                  {getAllStyles().map((s) => (
                    <button key={s.id} onClick={() => setStyle(s.id)} className={`p-6 rounded-2xl border-2 text-left transition-all ${style === s.id ? 'border-indigo-600 bg-white shadow-xl shadow-indigo-50/50' : 'border-slate-50 bg-slate-50/50 hover:border-slate-200'}`}>
                      <h3 className="font-bold text-base mb-2">{s.name}</h3>
                      <p className="text-xs text-slate-400 leading-relaxed font-medium">{s.desc}</p>
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-8 pt-6 border-t border-slate-50 border-l-4 border-indigo-600 pl-4">
                  <Users className="text-indigo-600" size={20} />
                  <h2 className="text-xl font-black tracking-tight">목소리 및 속도</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
                  {voices.map((v) => (
                    <button key={v.id} onClick={() => setVoice(v.id)} className={`px-5 py-4 rounded-xl border-2 text-left flex items-center justify-between transition-all ${voice === v.id ? 'border-indigo-600 bg-white shadow-md' : 'border-slate-50 text-slate-400 bg-slate-50/30'}`}>
                      <div>
                        <div className={`font-bold text-sm ${voice === v.id ? 'text-slate-900' : 'text-slate-500'}`}>{v.name}</div>
                        <div className="text-[9px] font-black uppercase tracking-tighter opacity-40">{v.sub}</div>
                      </div>
                      <span className={`text-[10px] font-black px-1.5 py-0.5 rounded ${voice === v.id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-400'}`}>{v.gender}</span>
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  {['slow', 'normal', 'fast'].map(s => (
                    <button key={s} onClick={() => setVoiceSpeed(s)} className={`flex-1 py-3.5 rounded-xl font-bold text-xs transition-all ${voiceSpeed === s ? 'bg-slate-900 text-white shadow-lg' : 'bg-white border-2 border-slate-50 text-slate-300'}`}>
                      {s === 'slow' ? '느리게' : s === 'normal' ? '보통' : '빠르게'}
                    </button>
                  ))}
                </div>
              </section>

              <div className="pt-10 flex gap-4">
                <button onClick={handleVoicePreview} disabled={isPreviewing} className={`flex-1 py-5 rounded-2xl border-2 border-slate-900 font-bold text-sm flex items-center justify-center gap-2 transition-all ${isPreviewing ? 'opacity-50 cursor-not-allowed' : 'hover:bg-slate-50'}`}>
                  {isPreviewing ? <Loader2 size={16} className="animate-spin" /> : <Play size={16}/>} 목소리 미리듣기
                </button>
                <button onClick={() => setStep(2)} className="flex-[1.5] bg-indigo-600 text-white py-5 rounded-2xl font-black text-lg shadow-2xl shadow-indigo-100 hover:bg-indigo-700 transition-all flex items-center justify-center gap-2">
                  다음 단계로 이동 <ArrowRight size={20} />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="bg-slate-50 rounded-[40px] p-24 text-center animate-in zoom-in-95 border-2 border-dashed border-slate-200">
              <div className="bg-white p-7 rounded-full w-24 h-24 flex items-center justify-center mx-auto mb-8 shadow-sm border border-slate-100">
                <Upload className="text-indigo-600" size={36} />
              </div>
              <h2 className="text-3xl font-black mb-4 tracking-tight">PDF 문서를 불러오세요</h2>
              <p className="text-slate-400 mb-12 max-w-sm mx-auto font-medium text-center text-sm leading-relaxed">AI가 모든 페이지를 분석하여 정제된 구어체 대본으로 변환합니다.</p>
              <input type="file" id="pdf-input" className="hidden" accept=".pdf" onChange={handleFileUpload} />
              <div className="flex justify-center">
                <label htmlFor="pdf-input" className="bg-indigo-600 text-white px-14 py-5 rounded-3xl font-black text-xl cursor-pointer hover:bg-black transition-all inline-flex items-center gap-4 shadow-2xl shadow-indigo-100">
                  {isProcessing ? <Loader2 className="animate-spin" /> : <><FileText /> PDF 파일 선택</>}
                </label>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in duration-700">
              <div className="lg:col-span-8 space-y-4">
                {pages.map((page, idx) => (
                  <div key={idx} className={`bg-white rounded-3xl border transition-all overflow-hidden flex flex-col md:flex-row ${currentProcessingIndex === idx ? 'border-indigo-600 ring-8 ring-indigo-50 shadow-xl' : 'border-slate-50 shadow-sm'}`}>
                    <div className="md:w-36 bg-slate-50 relative aspect-square flex items-center justify-center border-r border-slate-50">
                      <img src={page.rawUrl} className="w-full h-full object-contain p-3" alt="" />
                      <div className="absolute top-3 left-3 bg-black text-white px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider">{idx + 1}P</div>
                    </div>
                    <div className="flex-1 p-6 flex flex-col justify-between text-left">
                      <div className="space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Narration Script (130자 이내)</span>
                          <button onClick={() => autoSummarizePage(idx)} className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2.5 py-1.5 rounded-lg hover:bg-indigo-100 flex items-center gap-1"><Zap size={12}/> AI 정제</button>
                        </div>
                        <textarea className={`w-full h-20 focus:outline-none text-slate-700 leading-relaxed resize-none text-base font-medium border-none p-0 scrollbar-hide ${page.script.length > 130 ? 'text-rose-500' : ''}`} value={page.script} onChange={(e) => { const n = [...pages]; n[idx].script = e.target.value; setPages(n); }} />
                      </div>
                      <div className="flex items-center gap-5 mt-4 pt-4 border-t border-slate-50">
                         <div className={`text-[11px] font-black px-2 py-1 rounded-lg ${page.script.length > 130 ? 'bg-rose-50 text-rose-500' : 'bg-slate-100 text-slate-400'}`}>{page.script.length} / 130자</div>
                         {page.audioUrl && <div className="text-[11px] font-black text-emerald-500 flex items-center gap-1.5"><CheckCircle2 size={16}/> READY</div>}
                         <div className="flex items-center gap-1 text-[11px] font-black text-slate-300"><Clock size={14}/> {Math.round(page.duration || page.script.length / 4)}s</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="lg:col-span-4 space-y-6">
                <div className="bg-slate-900 rounded-[40px] p-10 sticky top-12 text-white shadow-2xl overflow-hidden border border-white/5">
                  <h3 className="font-black mb-8 flex items-center gap-2 text-indigo-400 uppercase tracking-tighter text-lg"><Settings size={20} /> 제작 설정</h3>
                  
                  <div className="space-y-4 mb-8">
                    <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                      <div className="text-[10px] font-black text-white/30 mb-1 uppercase tracking-widest">Active Style</div>
                      <div className="font-bold flex items-center gap-2 text-sm">{Object.values(narrationStyles).flat().find(s => s.id === style)?.name || "선택 안됨"}</div>
                    </div>
                    <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                      <div className="text-[10px] font-black text-white/30 mb-1 uppercase tracking-widest">Voice Model</div>
                      <div className="font-bold text-sm">{voices.find(v => v.id === voice)?.name}</div>
                    </div>
                  </div>

                  <div className="p-5 bg-white/5 rounded-2xl border border-white/10 mb-10">
                    <div className="flex justify-between items-center mb-4">
                      <div className="text-[10px] font-black text-white/30 uppercase tracking-widest flex items-center gap-1.5">
                        <Music size={12} /> BGM (배경음악)
                      </div>
                      {bgmUrl && (
                        <button onClick={() => { setBgmUrl(null); setBgmFile(null); }} className="text-[10px] text-rose-400 hover:text-rose-300 font-bold transition-colors">
                          삭제
                        </button>
                      )}
                    </div>
                    {!bgmUrl ? (
                      <div>
                        <input type="file" id="bgm-upload" accept="audio/*" onChange={handleBgmUpload} className="hidden" />
                        <label htmlFor="bgm-upload" className="w-full py-3 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl cursor-pointer flex justify-center items-center gap-2 transition-all">
                          <Upload size={14} /> BGM 추가하기
                        </label>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="text-xs font-bold text-emerald-400 truncate px-1">{bgmFile?.name}</div>
                        <div className="flex items-center gap-3 px-1">
                          <Volume2 size={14} className="text-white/50" />
                          <input 
                            type="range" min="0" max="1" step="0.01" 
                            value={bgmVolume} 
                            onChange={(e) => setBgmVolume(parseFloat(e.target.value))} 
                            className="flex-grow h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-indigo-500" 
                          />
                          <span className="text-[10px] font-bold w-8 text-right text-white/70">{Math.round(bgmVolume * 100)}%</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    <button onClick={generateAllAudio} disabled={isProcessing || pages.length === 0} className={`w-full py-5 rounded-2xl font-black flex items-center justify-center gap-3 transition-all ${isProcessing ? 'bg-white/10 text-white/30' : 'bg-white text-slate-900 hover:scale-[1.02] shadow-2xl'}`}>{isProcessing ? <Loader2 className="animate-spin" /> : <><Mic size={20} /> 음성 생성하기</>}</button>
                    <button onClick={renderFinalVideo} disabled={isRendering || pages.some(p => !p.audioUrl)} className={`w-full py-6 rounded-2xl font-black text-xl flex items-center justify-center gap-3 transition-all ${isRendering || pages.some(p => !p.audioUrl) ? 'bg-indigo-950 text-indigo-800' : 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-2xl shadow-indigo-900/50'}`}>{isRendering ? <Loader2 className="animate-spin" /> : <><Video size={24} /> 영상 렌더링</>}</button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 4 && videoUrl && (
            <div className="max-w-4xl mx-auto space-y-12">
              <div className="bg-slate-900 rounded-[60px] p-12 shadow-3xl animate-in zoom-in-95 duration-700 border border-white/5 relative overflow-hidden text-center">
                <video src={videoUrl} controls className="w-full rounded-[30px] shadow-2xl border border-white/10 mb-12" />
                <div className="flex flex-col items-center gap-8">
                  <div className="text-center">
                    <h3 className="text-white text-2xl font-black mb-2 tracking-tight">작업이 완료되었습니다</h3>
                    <p className="text-white/40 font-medium">고화질 파일을 다운로드하여 사역과 일상에 활용해보세요.</p>
                  </div>
                  <div className="flex gap-4">
                    <button onClick={() => setStep(1)} className="bg-white/10 text-white px-10 py-5 rounded-3xl font-black hover:bg-white/20 transition-all text-sm">새 작업 시작</button>
                    <a href={videoUrl} download="miracle_sync_video.webm" className="bg-indigo-600 text-white px-12 py-5 rounded-3xl font-black text-2xl flex items-center gap-4 shadow-3xl shadow-indigo-900/50 hover:bg-indigo-500 transition-all scale-105 active:scale-95"><Download size={26} /> 다운로드</a>
                  </div>
                </div>
              </div>

              <div className="animate-in fade-in slide-in-from-bottom-8 duration-1000">
                <div className="flex items-center gap-3 mb-8 px-4">
                  <Youtube className="text-rose-600" size={28} />
                  <h2 className="text-2xl font-black tracking-tight">배포 가이드 및 홍보 메시지</h2>
                </div>

                {isGeneratingMeta ? (
                  <div className="bg-slate-50 rounded-3xl p-20 flex flex-col items-center justify-center border border-slate-100">
                    <Loader2 className="animate-spin text-indigo-600 mb-4" size={40} />
                    <p className="font-bold text-slate-400">배포 정보를 구성하는 중입니다...</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-6">
                      <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm relative group">
                        <div className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-4">YouTube Title</div>
                        <input
                          type="text"
                          value={metadata.title}
                          onChange={(e) => setMetadata({ ...metadata, title: e.target.value })}
                          className="w-full font-bold text-lg text-slate-800 border-none focus:ring-0 p-0 placeholder-slate-300 bg-transparent"
                          placeholder="제목이 생성됩니다..."
                        />
                        <button onClick={() => copyToClipboard(metadata.title, 'title')} className="absolute top-8 right-8 text-slate-400 hover:text-indigo-600 transition-colors">
                          {copiedId === 'title' ? <ClipboardCheck size={20} className="text-emerald-500" /> : <Copy size={20} />}
                        </button>
                      </div>
                      <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm relative group">
                        <div className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-4">Description & Tags</div>
                        <textarea
                          value={metadata.description}
                          onChange={(e) => setMetadata({ ...metadata, description: e.target.value })}
                          className="w-full text-sm text-slate-600 leading-relaxed border-none focus:ring-0 p-0 resize-none h-32 placeholder-slate-300 bg-transparent mb-4"
                          placeholder="설명이 생성됩니다..."
                        />
                        <input
                          type="text"
                          value={metadata.hashtags}
                          onChange={(e) => setMetadata({ ...metadata, hashtags: e.target.value })}
                          className="w-full text-indigo-600 font-bold text-sm border-none focus:ring-0 p-0 placeholder-indigo-300 bg-transparent"
                          placeholder="#해시태그"
                        />
                        <button onClick={() => copyToClipboard(`${metadata.description}\n\n${metadata.hashtags}`, 'desc')} className="absolute top-8 right-8 text-slate-400 hover:text-indigo-600 transition-colors">
                          {copiedId === 'desc' ? <ClipboardCheck size={20} className="text-emerald-500" /> : <Copy size={20} />}
                        </button>
                      </div>
                    </div>
                    <div className="bg-indigo-50/30 rounded-3xl p-8 border border-indigo-100 shadow-sm flex flex-col h-full group">
                      <div className="text-[10px] font-black text-indigo-300 uppercase tracking-widest mb-4 flex items-center gap-2"><MessageSquare size={14} /> Church Member Message</div>
                      <div className="flex-grow">
                        <textarea
                          value={metadata.message}
                          onChange={(e) => setMetadata({ ...metadata, message: e.target.value })}
                          className="w-full h-full p-6 bg-white rounded-2xl text-slate-700 leading-relaxed text-base font-medium italic shadow-inner border border-indigo-50 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-100 placeholder-slate-300"
                          placeholder="성도들에게 보낼 메시지가 생성됩니다..."
                        />
                      </div>
                      <div className="mt-8">
                        <button onClick={() => copyToClipboard(metadata.message, 'msg')} className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-black flex items-center justify-center gap-2 hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-100">
                          {copiedId === 'msg' ? <ClipboardCheck size={20} /> : <Copy size={20} />} 메시지 복사하기
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="mt-12 max-w-xl mx-auto p-5 bg-rose-50 border border-rose-100 text-rose-600 rounded-3xl flex items-center gap-4 animate-bounce text-left">
            <AlertCircle size={24} className="flex-shrink-0" />
            <span className="font-bold text-sm leading-tight text-left">{error}</span>
          </div>
        )}

        <canvas ref={canvasRef} width={1280} height={720} className="hidden" />
      </div>

      <footer className="w-full py-10 mt-16 border-t border-slate-100 text-center">
        <p className="text-slate-300 text-xs font-black uppercase tracking-widest mb-1">Miracle AI Ministry Lab</p>
        <p className="text-slate-500 text-sm font-bold tracking-tighter">미라클ai목회연구소 제공</p>
      </footer>
      
      <style dangerouslySetInnerHTML={{ __html: `
        textarea::-webkit-scrollbar { width: 0px; }
        .shadow-3xl { box-shadow: 0 40px 100px -20px rgba(0,0,0,0.8); }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        @keyframes fade-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-in { animation: fade-in 0.5s ease-out forwards; }
      `}} />
    </div>
  );
};

export default App;
