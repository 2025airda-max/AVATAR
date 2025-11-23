
import React, { useState, useEffect } from 'react';
import { ToggleSwitch } from './ToggleSwitch';
import { SelectInput } from './SelectInput';
import { generateSpeech } from '../services/geminiService';
import { GeneratedAudio } from '../types';

const BackIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
    </svg>
);

const PlayIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);

const StopIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);

const DownloadIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
);

interface VoiceoverPageProps {
    onNavigateBack: () => void;
}

// Available voices in Gemini
const VOICES = [
    { name: 'Puck', label: 'Puck (Мужской, мягкий)', gender: 'Male' },
    { name: 'Charon', label: 'Charon (Мужской, глубокий)', gender: 'Male' },
    { name: 'Kore', label: 'Kore (Женский, спокойный)', gender: 'Female' },
    { name: 'Fenrir', label: 'Fenrir (Мужской, энергичный)', gender: 'Male' },
    { name: 'Zephyr', label: 'Zephyr (Женский, нежный)', gender: 'Female' },
];

const TONES = [
    { value: 'Normal', label: 'Обычный' },
    { value: 'Cheerfully', label: 'Радостный' },
    { value: 'Sadly', label: 'Грустный' },
    { value: 'Seriously', label: 'Серьезный' },
    { value: 'Whispering', label: 'Шепот' },
    { value: 'Shouting', label: 'Крик' },
    { value: 'Professionally', label: 'Профессиональный' },
    { value: 'Softly', label: 'Мягкий' },
    { value: 'Roughly', label: 'Грубый' },
];

const SPEEDS = [
    { value: 'Normal', label: 'Нормальная' },
    { value: 'Very Slow', label: 'Очень медленно' },
    { value: 'Slow', label: 'Медленно' },
    { value: 'Fast', label: 'Быстро' },
    { value: 'Very Fast', label: 'Очень быстро' },
];

const PITCHES = [
    { value: 'Normal', label: 'Нормальный' },
    { value: 'Low', label: 'Низкий' },
    { value: 'High', label: 'Высокий' },
];

const STYLES = [
    { value: 'Normal', label: 'Обычный' },
    { value: 'Narrative', label: 'Повествование' },
    { value: 'News', label: 'Новости' },
    { value: 'Conversational', label: 'Разговорный' },
    { value: 'Formal', label: 'Формальный' },
];

const LANGUAGES = [
    { value: 'Russian', label: 'Русский' },
    { value: 'English', label: 'Английский' },
    { value: 'Spanish', label: 'Испанский' },
    { value: 'French', label: 'Французский' },
    { value: 'German', label: 'Немецкий' },
];

export const VoiceoverPage: React.FC<VoiceoverPageProps> = ({ onNavigateBack }) => {
    const [text, setText] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [generatedAudios, setGeneratedAudios] = useState<GeneratedAudio[]>([]);

    // Settings controls
    const [isVoiceSettingsEnabled, setIsVoiceSettingsEnabled] = useState(true);
    const [genderFilter, setGenderFilter] = useState<'All' | 'Male' | 'Female'>('All');
    const [selectedVoice, setSelectedVoice] = useState(VOICES[0].name);

    // Advanced controls - storing LABELS (Russian text) in state for display in SelectInput
    const [selectedTone, setSelectedTone] = useState(TONES[0].label);
    const [selectedSpeed, setSelectedSpeed] = useState(SPEEDS[0].label);
    const [selectedPitch, setSelectedPitch] = useState(PITCHES[0].label);
    const [selectedStyle, setSelectedStyle] = useState(STYLES[0].label);
    const [selectedLanguage, setSelectedLanguage] = useState(LANGUAGES[0].label);

    const [isCustomPromptEnabled, setIsCustomPromptEnabled] = useState(false);
    const [customPrompt, setCustomPrompt] = useState('');
    
    const [previewAudio, setPreviewAudio] = useState<HTMLAudioElement | null>(null);
    const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
    const [isPreviewLoading, setIsPreviewLoading] = useState(false);

    // UI Helpers
    const filteredVoices = genderFilter === 'All' ? VOICES : VOICES.filter(v => v.gender === genderFilter);
    
    useEffect(() => {
        if (!filteredVoices.find(v => v.name === selectedVoice)) {
            setSelectedVoice(filteredVoices[0]?.name || VOICES[0].name);
        }
    }, [genderFilter, filteredVoices, selectedVoice]);

    useEffect(() => {
        return () => {
            if (previewAudio) {
                previewAudio.pause();
                previewAudio.src = '';
            }
        };
    }, [previewAudio]);

    const getSettingValue = (options: {value: string, label: string}[], label: string) => {
        return options.find(o => o.label === label)?.value || 'Normal';
    };

    const buildInstruction = () => {
        const tone = getSettingValue(TONES, selectedTone);
        const speed = getSettingValue(SPEEDS, selectedSpeed);
        const pitch = getSettingValue(PITCHES, selectedPitch);
        const style = getSettingValue(STYLES, selectedStyle);
        const language = getSettingValue(LANGUAGES, selectedLanguage);

        let instructions = [];
        if (tone !== 'Normal') instructions.push(`Speak ${tone}`);
        if (speed !== 'Normal') instructions.push(`speak with ${speed} speed`);
        if (pitch !== 'Normal') instructions.push(`speak with ${pitch} pitch`);
        if (style !== 'Normal') instructions.push(`use a ${style} style`);
        if (language !== 'Russian') instructions.push(`speak in ${language}`);
        
        if (isCustomPromptEnabled && customPrompt.trim()) {
            instructions.push(customPrompt);
        }
        
        return instructions.join(', ');
    };

    const handlePreviewVoice = async () => {
        if (isPreviewLoading || isPreviewPlaying) {
             if (previewAudio) {
                previewAudio.pause();
                setIsPreviewPlaying(false);
            }
            return;
        }

        setIsPreviewLoading(true);
        try {
            const language = getSettingValue(LANGUAGES, selectedLanguage);
            // Short sample text
            const sampleText = language === 'English' 
                ? "Hello, this is a sample of my voice." 
                : "Привет, это пример звучания моего голоса.";
            
            const instruction = buildInstruction();
            const audioUrl = await generateSpeech(sampleText, selectedVoice, instruction);
            
            const audio = new Audio(audioUrl);
            audio.onended = () => setIsPreviewPlaying(false);
            audio.onplay = () => setIsPreviewPlaying(true);
            setPreviewAudio(audio);
            
            await audio.play();
        } catch (e) {
            console.error("Preview failed", e);
            alert("Не удалось воспроизвести пример голоса");
            setIsPreviewPlaying(false);
        } finally {
            setIsPreviewLoading(false);
        }
    };

    const handleGenerate = async () => {
        if (!text.trim()) {
            setError('Пожалуйста, введите текст для озвучки.');
            return;
        }

        setIsLoading(true);
        setError('');

        try {
            const instruction = buildInstruction();
            const audioUrl = await generateSpeech(text, selectedVoice, instruction);
            
            const newAudio: GeneratedAudio = {
                id: Date.now().toString(),
                src: audioUrl,
                text: text.length > 50 ? text.substring(0, 50) + '...' : text,
                voice: VOICES.find(v => v.name === selectedVoice)?.label || selectedVoice,
                timestamp: Date.now()
            };

            setGeneratedAudios(prev => [newAudio, ...prev]);

        } catch (e) {
            setError(e instanceof Error ? e.message : 'Ошибка генерации аудио');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-brand-primary flex flex-col md:flex-row">
            {/* Mobile Header */}
            <header className="md:hidden p-4 bg-brand-secondary/50 backdrop-blur-sm border-b border-brand-secondary flex items-center gap-4">
                <button onClick={onNavigateBack} className="text-brand-text-secondary hover:text-brand-accent transition-colors">
                    <BackIcon />
                </button>
                <h1 className="text-xl font-bold text-brand-text-primary">Озвучка</h1>
            </header>

            {/* Sidebar */}
            <aside className="w-full md:w-96 bg-brand-secondary/30 p-4 md:p-6 flex-shrink-0 space-y-6 md:h-screen md:overflow-y-auto">
                <div className="hidden md:flex items-center gap-4">
                    <button onClick={onNavigateBack} className="text-brand-text-secondary hover:text-brand-accent transition-colors">
                        <BackIcon />
                    </button>
                    <div>
                        <h1 className="text-2xl font-bold text-brand-text-primary">Озвучка</h1>
                        <p className="text-sm text-brand-text-secondary">Студия синтеза речи</p>
                    </div>
                </div>

                {/* Text Input */}
                <div>
                    <label className="block text-sm font-medium text-brand-text-secondary mb-1">Текст для озвучки</label>
                    <textarea
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        className="w-full h-32 bg-brand-secondary border border-gray-600 rounded-md p-3 text-brand-text-primary focus:outline-none focus:border-brand-accent resize-none"
                        placeholder="Введите текст здесь..."
                    />
                </div>

                {/* Voice Settings */}
                <div className="space-y-4 pt-4 border-t border-brand-secondary">
                    <ToggleSwitch label="Настройки голоса" enabled={isVoiceSettingsEnabled} onChange={setIsVoiceSettingsEnabled} />
                    {isVoiceSettingsEnabled && (
                        <div className="space-y-4 pl-2">
                            {/* Gender Selection - As sliders/tabs */}
                            <div>
                                <label className="block text-xs font-medium text-brand-text-secondary mb-1">Пол</label>
                                <div className="flex bg-brand-secondary rounded-lg p-1 relative">
                                    <div 
                                        className="absolute top-1 bottom-1 bg-brand-accent rounded-md transition-all duration-300"
                                        style={{
                                            left: genderFilter === 'All' ? '1%' : genderFilter === 'Male' ? '34%' : '67%',
                                            width: '32%'
                                        }}
                                    ></div>
                                    <button onClick={() => setGenderFilter('All')} className={`flex-1 py-1.5 text-xs font-medium z-10 transition-colors ${genderFilter === 'All' ? 'text-brand-primary' : 'text-brand-text-secondary'}`}>Все</button>
                                    <button onClick={() => setGenderFilter('Male')} className={`flex-1 py-1.5 text-xs font-medium z-10 transition-colors ${genderFilter === 'Male' ? 'text-brand-primary' : 'text-brand-text-secondary'}`}>Мужской</button>
                                    <button onClick={() => setGenderFilter('Female')} className={`flex-1 py-1.5 text-xs font-medium z-10 transition-colors ${genderFilter === 'Female' ? 'text-brand-primary' : 'text-brand-text-secondary'}`}>Женский</button>
                                </div>
                            </div>

                            {/* Voice Selection with Preview */}
                            <div>
                                <label className="block text-xs font-medium text-brand-text-secondary mb-1">Голос</label>
                                <div className="flex gap-2">
                                    <div className="flex-grow">
                                        <select
                                            value={selectedVoice}
                                            onChange={(e) => setSelectedVoice(e.target.value)}
                                            className="w-full pl-3 pr-8 py-2 text-base bg-brand-secondary border-gray-600 focus:outline-none focus:ring-brand-accent focus:border-brand-accent sm:text-sm rounded-md text-brand-text-primary"
                                        >
                                            {filteredVoices.map(v => (
                                                <option key={v.name} value={v.name}>{v.label}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <button
                                        onClick={handlePreviewVoice}
                                        disabled={isPreviewLoading}
                                        className={`flex items-center justify-center w-10 h-10 rounded-md transition-colors ${isPreviewPlaying ? 'bg-brand-accent text-brand-primary' : 'bg-brand-secondary text-brand-text-secondary hover:text-brand-accent hover:bg-brand-secondary/80'}`}
                                        title="Прослушать голос"
                                    >
                                        {isPreviewLoading ? <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div> : isPreviewPlaying ? <StopIcon /> : <PlayIcon />}
                                    </button>
                                </div>
                            </div>
                            
                            {/* Extended Settings Dropdowns - Using localized labels for UI */}
                            <SelectInput label="Эмоция (Тон)" value={selectedTone} onChange={setSelectedTone} options={TONES.map(t => t.label)} />
                            <SelectInput label="Скорость речи" value={selectedSpeed} onChange={setSelectedSpeed} options={SPEEDS.map(s => s.label)} />
                            <SelectInput label="Высота голоса" value={selectedPitch} onChange={setSelectedPitch} options={PITCHES.map(p => p.label)} />
                            <SelectInput label="Стиль речи" value={selectedStyle} onChange={setSelectedStyle} options={STYLES.map(s => s.label)} />
                            <SelectInput label="Язык (Акцент)" value={selectedLanguage} onChange={setSelectedLanguage} options={LANGUAGES.map(l => l.label)} />

                        </div>
                    )}
                </div>

                {/* Custom Prompt */}
                <div className="space-y-4 pt-4 border-t border-brand-secondary">
                    <ToggleSwitch label="Свой промпт (для профи)" enabled={isCustomPromptEnabled} onChange={setIsCustomPromptEnabled} />
                    {isCustomPromptEnabled && (
                         <div className="pl-2">
                             <input
                                type="text"
                                value={customPrompt}
                                onChange={(e) => setCustomPrompt(e.target.value)}
                                className="w-full bg-brand-secondary border border-gray-600 rounded-md p-2 text-brand-text-primary text-sm focus:outline-none focus:border-brand-accent"
                                placeholder="Напр.: speak with a slight french accent"
                             />
                             <p className="text-xs text-brand-text-secondary mt-1">Дополнительные инструкции для модели.</p>
                         </div>
                    )}
                </div>

                {/* Generate Button */}
                <div className="pt-4 sticky bottom-0 bg-brand-secondary/30 md:bg-transparent pb-4 md:pb-0">
                    <button
                        onClick={handleGenerate}
                        disabled={isLoading || !text.trim()}
                        className="w-full bg-brand-accent text-brand-primary font-bold py-3 px-4 rounded-md hover:bg-amber-400 transition-colors disabled:bg-gray-500 disabled:cursor-not-allowed flex items-center justify-center"
                    >
                        {isLoading ? 'Генерация...' : 'Сгенерировать озвучку'}
                    </button>
                    {error && <p className="text-sm text-center text-red-500 mt-2">{error}</p>}
                </div>

            </aside>

            {/* Main Content */}
            <main className="flex-1 bg-brand-primary p-4 md:p-8 overflow-y-auto h-[calc(100vh-60px)] md:h-screen">
                <h2 className="text-xl font-bold mb-6 text-brand-text-primary">Ваши записи</h2>
                
                {generatedAudios.length === 0 ? (
                     <div className="flex flex-col items-center justify-center h-64 border-2 border-dashed border-brand-secondary rounded-lg text-brand-text-secondary">
                        <div className="mb-2 text-4xl">🎙️</div>
                        <p>Здесь появятся сгенерированные аудиофайлы</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {generatedAudios.map((audio) => (
                            <div key={audio.id} className="bg-brand-secondary/20 border border-brand-secondary rounded-lg p-4 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between transition-all hover:border-brand-secondary/80">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="px-2 py-0.5 bg-brand-accent/20 text-brand-accent text-xs rounded-full font-medium">{audio.voice}</span>
                                        <span className="text-xs text-brand-text-secondary">{new Date(audio.timestamp).toLocaleTimeString()}</span>
                                    </div>
                                    <p className="text-brand-text-primary text-sm line-clamp-2" title={text}>{audio.text}</p>
                                </div>
                                <div className="flex items-center gap-3 w-full md:w-auto">
                                    <audio controls src={audio.src} className="h-8 w-full md:w-64 rounded-md" />
                                    <a 
                                        href={audio.src} 
                                        download={`voiceover_${audio.id}.wav`}
                                        className="p-2 bg-brand-secondary hover:bg-slate-600 rounded-full text-brand-text-primary transition-colors flex-shrink-0"
                                        title="Скачать WAV"
                                    >
                                        <DownloadIcon />
                                    </a>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
};
