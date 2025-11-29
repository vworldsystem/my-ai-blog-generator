
import React, { useState, useEffect } from 'react';
import { CATEGORIES, COLOR_THEMES, ASPECT_RATIOS } from '../constants';
import { generateTopicIdeas, analyzeSerp, generateCatchyTitles } from '../services/geminiService';
import { SparklesIcon, ArrowPathIcon } from './Icons';
import type { PostOptions, SerpAnalysisResult } from '../types';

interface PostGeneratorProps {
    onGeneratePost: (options: PostOptions) => void;
    isLoading: boolean;
}

// Helper component for advanced option checkboxes
const CheckboxOption = ({ id, label, description, checked, onChange, disabled = false }: { id: string; label: string; description: string; checked: boolean; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; disabled?: boolean; }) => (
    <div className="flex items-start">
        <input
            id={id}
            type="checkbox"
            checked={checked}
            onChange={onChange}
            disabled={disabled}
            className="mt-1 flex-shrink-0 focus:ring-indigo-500 h-4 w-4 text-indigo-600 border-slate-300 rounded bg-slate-50 disabled:opacity-50"
        />
        <div className="ml-3 text-sm">
            <label htmlFor={id} className={`font-medium ${disabled ? 'text-slate-400' : 'text-slate-800'}`}>
                {label}
            </label>
            <p className="text-slate-500 text-xs">{description}</p>
        </div>
    </div>
);

const BLOG_TYPES = [
    { id: 'naver', name: '네이버 쇼핑 수익화' },
    { id: 'google', name: '구글블로거(일반범용)' },
    { id: 'affiliate', name: '수익화 블로그(쿠팡,알리 등)' }
] as const;


const PostGenerator: React.FC<PostGeneratorProps> = ({ onGeneratePost, isLoading }) => {
    const [currentDateTime, setCurrentDateTime] = useState('');

    useEffect(() => {
        const now = new Date();
        const formattedDateTime = now.toLocaleString('ko-KR', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            weekday: 'long',
            hour: 'numeric',
            minute: 'numeric',
            hour12: true,
        });
        setCurrentDateTime(formattedDateTime);
    }, []);
    
    const placeholderTopic = '예시: 비타민C 잘고르는 방법';
    const [activeTab, setActiveTab] = useState<'topics' | 'keywords' | 'titles'>('topics');
    
    // Topic Ideas State
    const [selectedCategory, setSelectedCategory] = useState(CATEGORIES[0]);
    const [customCategory, setCustomCategory] = useState('');
    const [topicIdeas, setTopicIdeas] = useState<string[]>([]);
    const [isGeneratingTopics, setIsGeneratingTopics] = useState(false);
    const [topicError, setTopicError] = useState<string | null>(null);

    // SERP Analysis State
    const [keywordForAnalysis, setKeywordForAnalysis] = useState('');
    const [isAnalyzingSerp, setIsAnalyzingSerp] = useState(false);
    const [serpAnalysis, setSerpAnalysis] = useState<SerpAnalysisResult | null>(null);
    const [serpError, setSerpError] = useState<string | null>(null);

    // Title Generation State
    const [keywordForTitles, setKeywordForTitles] = useState('');
    const [isGeneratingTitles, setIsGeneratingTitles] = useState(false);
    const [catchyTitles, setCatchyTitles] = useState<string[]>([]);
    const [titleError, setTitleError] = useState<string | null>(null);

    // Post Generation State
    const [postOptions, setPostOptions] = useState<PostOptions>({
        topic: '',
        theme: COLOR_THEMES[0].value,
        requests: '예: \'최고의 캠핑 의자 추천\' 내용을 포함하고, 쿠팡 파트너스 문구를 마지막에 넣어주세요.',
        blogType: 'naver',
        advanced: {
            generateMainImage: true,
            generateSubImages: true,
            aspectRatio: '16:9',
            includeInteractive: false,
        }
    });
    const [customTheme, setCustomTheme] = useState('');
    
    const handleOptionChange = <K extends keyof PostOptions>(key: K, value: PostOptions[K]) => {
        setPostOptions(prev => ({ ...prev, [key]: value }));
    };
    
    const handleAdvancedOptionChange = <K extends keyof PostOptions['advanced']>(key: K, value: PostOptions['advanced'][K]) => {
        setPostOptions(prev => ({
            ...prev,
            advanced: {
                ...prev.advanced,
                [key]: value,
            },
        }));
    };

    const handleThemeChange = (themeValue: string) => {
        if (themeValue === 'custom') {
            handleOptionChange('theme', 'custom');
        } else {
            if(postOptions.theme === 'custom') setCustomTheme(''); // Clear custom input when switching away
            handleOptionChange('theme', themeValue);
        }
    };

    const handleGenerateTopics = async () => {
        setIsGeneratingTopics(true);
        setTopicError(null);
        setTopicIdeas([]);
        const categoryToUse = selectedCategory === '기타(사용자입력)' ? customCategory : selectedCategory;
        try {
            const ideas = await generateTopicIdeas(categoryToUse);
            setTopicIdeas(ideas);
        } catch (err) {
            setTopicError(err instanceof Error ? err.message : '주제 생성 중 오류 발생');
        } finally {
            setIsGeneratingTopics(false);
        }
    };
    
    const handleTopicSelect = (idea: string) => {
        handleOptionChange('topic', idea);
        document.getElementById('post-generation-section')?.scrollIntoView({ behavior: 'smooth' });
    };

    const handleAnalyzeSerp = async () => {
        if (!keywordForAnalysis.trim()) return;
        setIsAnalyzingSerp(true);
        setSerpError(null);
        setSerpAnalysis(null);
        try {
            const result = await analyzeSerp(keywordForAnalysis);
            setSerpAnalysis(result);
        } catch (err) {
            setSerpError(err instanceof Error ? err.message : 'SERP 분석 중 오류가 발생했습니다.');
        } finally {
            setIsAnalyzingSerp(false);
        }
    };

    const handleGenerateTitles = async () => {
        if (!keywordForTitles.trim()) return;
        setIsGeneratingTitles(true);
        setTitleError(null);
        setCatchyTitles([]);
        try {
            const titles = await generateCatchyTitles(keywordForTitles);
            setCatchyTitles(titles);
        } catch (err) {
            setTitleError(err instanceof Error ? err.message : '제목 생성 중 오류가 발생했습니다.');
        } finally {
            setIsGeneratingTitles(false);
        }
    };
    
    const handleFinalGenerate = () => {
        const finalOptions = { ...postOptions };
        if (postOptions.theme === 'custom') {
            finalOptions.theme = customTheme.trim() || COLOR_THEMES[0].value;
        }
        if (finalOptions.topic.trim() === '') {
            finalOptions.topic = "가장 인기있는 블로그 주제"; // Fallback topic
        }
        onGeneratePost(finalOptions);
    };

    const isCustomCategory = selectedCategory === '기타(사용자입력)';
    const canGenerateTopics = !isCustomCategory || (isCustomCategory && customCategory.trim() !== '');
    const isCustomTheme = postOptions.theme === 'custom';

    const TabButton = ({ id, label }: { id: 'topics' | 'keywords' | 'titles'; label: string; }) => (
        <button
            onClick={() => setActiveTab(id)}
            className={`w-full text-center py-2.5 rounded-full text-sm font-bold transition-all duration-300 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-opacity-50 ${activeTab === id ? 'bg-white shadow-md text-indigo-600' : 'text-slate-600 hover:bg-white/60'}`}
        >
            {label}
        </button>
    );
    
    return (
        <div className="space-y-8">
            <div className="bg-white/50 backdrop-blur-sm rounded-lg p-2.5 text-center text-sm text-slate-500 border border-slate-200/80 shadow-sm">
                {currentDateTime} &nbsp;&nbsp;&nbsp; 서울: 맑음, 3°C (37°F)
            </div>

            {/* Topic/Keyword Section */}
            <section className="bg-white rounded-xl p-4 sm:p-6 border border-slate-200/80 shadow-lg shadow-slate-200/50">
                <div className="bg-slate-100 p-1.5 rounded-full flex items-center mb-6">
                    <TabButton id="topics" label="💡 주제 아이디어" />
                    <TabButton id="keywords" label="🔬 경쟁 분석" />
                    <TabButton id="titles" label="✍️ 제목 만들기" />
                </div>

                {activeTab === 'topics' && (
                    <div className="animate-fade-in">
                        <div className="flex flex-wrap justify-between items-center mb-6 gap-4">
                            <div>
                               <h2 className="text-xl font-bold text-slate-900">주제 아이디어 얻기</h2>
                               <p className="text-slate-500 text-sm mt-1">카테고리를 선택하고 독자의 흥미를 끌 트렌디한 주제를 추천받으세요.</p>
                            </div>
                            <a href="https://creator-advisor.naver.com/" target="_blank" rel="noopener noreferrer" className="bg-gradient-to-r from-amber-400 to-orange-500 text-black font-bold py-2 px-4 rounded-lg flex items-center gap-2 text-sm whitespace-nowrap shadow-md hover:shadow-lg transition-shadow">
                                <span className="text-yellow-900">⭐</span> 네이버 Creator Advisor
                            </a>
                        </div>
                        
                        <div className="space-y-4 bg-slate-50/70 p-6 rounded-xl border border-slate-200/90">
                            <div>
                                <label htmlFor="category-select" className="block text-sm font-medium text-slate-700 mb-2">카테고리 선택</label>
                                <select
                                    id="category-select"
                                    value={selectedCategory}
                                    onChange={(e) => setSelectedCategory(e.target.value)}
                                    className="w-full bg-white border border-slate-300 rounded-lg shadow-sm px-4 py-3 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                                >
                                    {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                </select>
                            </div>
                            {isCustomCategory && (
                                <input
                                    type="text"
                                    value={customCategory}
                                    onChange={(e) => setCustomCategory(e.target.value)}
                                    placeholder="카테고리를 직접 입력하세요"
                                    className="w-full bg-white border border-slate-300 rounded-lg shadow-sm px-4 py-3 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                                />
                            )}
                             <button 
                                onClick={handleGenerateTopics}
                                disabled={!canGenerateTopics || isGeneratingTopics}
                                className="w-full bg-gradient-to-br from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 text-white font-bold py-3 px-4 rounded-lg shadow-lg hover:shadow-indigo-500/30 transition-all duration-300 disabled:from-slate-400 disabled:to-slate-500 disabled:cursor-not-allowed disabled:shadow-none"
                            >
                                {isGeneratingTopics ? '주제 추천 중...' : '카테고리별 주제 추천받기'}
                            </button>
                        </div>

                        {topicError && <p className="text-red-500 text-sm mt-4 text-center">{topicError}</p>}
                        {topicIdeas.length > 0 && (
                            <div className="mt-8">
                                <h3 className="text-lg font-semibold text-slate-900 mb-4 text-center">👇 추천 주제 (하나를 선택하여 시작하세요)</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {topicIdeas.map((idea, index) => (
                                        <button 
                                            key={index}
                                            onClick={() => handleTopicSelect(idea)}
                                            className="w-full text-left p-4 bg-slate-100 hover:bg-indigo-100 rounded-lg transition-all duration-200 text-slate-700 hover:text-indigo-700 border border-transparent hover:border-indigo-300 transform hover:scale-105"
                                        >
                                            {idea}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}
                
                {activeTab === 'keywords' && (
                     <div className="animate-fade-in">
                        <div className="flex flex-wrap justify-between items-center mb-6 gap-4">
                             <div>
                               <h2 className="text-xl font-bold text-slate-900">경쟁 포스트 분석 (SERP)</h2>
                               <p className="text-slate-500 text-sm mt-1">상위 노출 포스트를 분석하여 내 글의 경쟁력을 높일 아이디어를 얻으세요.</p>
                            </div>
                             <a href="https://whereispost.com/keyword/" target="_blank" rel="noopener noreferrer" className="bg-gradient-to-r from-teal-400 to-cyan-500 text-black font-bold py-2 px-4 rounded-lg flex items-center gap-2 text-sm whitespace-nowrap shadow-md hover:shadow-lg transition-shadow">
                                <span className="text-cyan-900">🔑</span> 키워드 마스터
                            </a>
                        </div>
                        <div className="space-y-4 bg-slate-50/70 p-6 rounded-xl border border-slate-200/90">
                            <label htmlFor="keyword-input" className="block text-sm font-medium text-slate-700">분석할 핵심 키워드</label>
                            <div className="flex flex-col sm:flex-row gap-3">
                                <input
                                    id="keyword-input"
                                    type="text"
                                    value={keywordForAnalysis}
                                    onChange={(e) => setKeywordForAnalysis(e.target.value)}
                                    placeholder="예: 재테크, 제주도 맛집"
                                    className="flex-grow bg-white border border-slate-300 rounded-lg shadow-sm px-4 py-3 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                                />
                                <button
                                    onClick={handleAnalyzeSerp}
                                    disabled={isAnalyzingSerp || !keywordForAnalysis.trim()}
                                    className="bg-gradient-to-br from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 text-white font-bold py-3 px-4 rounded-lg shadow-lg hover:shadow-indigo-500/30 transition-all duration-300 disabled:from-slate-400 disabled:to-slate-500 disabled:cursor-not-allowed disabled:shadow-none whitespace-nowrap"
                                >
                                    {isAnalyzingSerp ? '분석 중...' : '분석 시작'}
                                </button>
                            </div>
                        </div>
                        
                        {isAnalyzingSerp && (
                             <div className="mt-6 p-8 bg-slate-50/70 rounded-xl text-center border border-slate-200/90">
                                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-500 mx-auto"></div>
                                <p className="text-slate-600 mt-4">상위 노출 포스트를 분석하고 있습니다...</p>
                            </div>
                        )}

                        {serpError && <p className="text-red-500 text-sm mt-4 text-center">{serpError}</p>}
                        
                        {serpAnalysis && !isAnalyzingSerp && (
                            <div className="mt-8 space-y-4 animate-fade-in">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="bg-slate-50 p-5 rounded-lg border border-slate-200/90">
                                        <h3 className="text-base font-semibold text-cyan-600 mb-2 flex items-center gap-2">
                                            <span className="text-lg">🔍</span> 검색 의도 분석
                                        </h3>
                                        <p className="text-slate-700 text-sm">{serpAnalysis.searchIntent}</p>
                                    </div>
                                    <div className="bg-slate-50 p-5 rounded-lg border border-slate-200/90">
                                        <h3 className="text-base font-semibold text-cyan-600 mb-3 flex items-center gap-2">
                                            <span className="text-lg">📋</span> 공통 주제 및 소제목
                                        </h3>
                                        <ul className="space-y-1.5 text-sm">
                                            {serpAnalysis.commonTopics.map((topic, index) => <li key={index} className="flex items-start"><span className="mr-2 mt-1 opacity-60">▪</span><span>{topic}</span></li>)}
                                        </ul>
                                    </div>
                                </div>
                                <div className="bg-slate-50 p-5 rounded-lg border border-slate-200/90">
                                    <h3 className="text-base font-semibold text-cyan-600 mb-2 flex items-center gap-2">
                                        <span className="text-lg">🚀</span> 콘텐츠 경쟁력 확보 전략
                                    </h3>
                                    <p className="text-slate-700 text-sm whitespace-pre-wrap">{serpAnalysis.contentSuggestions}</p>
                                </div>
                                {serpAnalysis.sources.length > 0 && (
                                     <div className="bg-slate-50 p-5 rounded-lg border border-slate-200/90">
                                        <h3 className="text-base font-semibold text-cyan-600 mb-3 flex items-center gap-2">
                                            <span className="text-lg">📚</span> 분석 참고자료
                                        </h3>
                                        <ul className="space-y-2 text-xs">
                                            {serpAnalysis.sources.map((source, index) => (
                                                <li key={index}>
                                                    <a href={source.uri} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:text-indigo-500 underline truncate block">
                                                        {source.title}
                                                    </a>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                <button 
                                    onClick={() => handleTopicSelect(keywordForAnalysis)}
                                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-lg shadow-lg transition"
                                >
                                    '{keywordForAnalysis}' 주제로 포스트 작성하기
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'titles' && (
                    <div className="animate-fade-in">
                         <div className="flex flex-wrap justify-between items-center mb-6 gap-4">
                           <div>
                                <h2 className="text-xl font-bold text-slate-900">매력적인 제목 만들기</h2>
                                <p className="text-slate-500 text-sm mt-1">클릭을 부르는 매력적인 블로그 포스트 제목 아이디어를 얻어보세요.</p>
                           </div>
                        </div>
                        <div className="space-y-4 bg-slate-50/70 p-6 rounded-xl border border-slate-200/90">
                            <label htmlFor="title-keyword-input" className="block text-sm font-medium text-slate-700">핵심 키워드</label>
                            <div className="flex flex-col sm:flex-row gap-3">
                                <input
                                    id="title-keyword-input"
                                    type="text"
                                    value={keywordForTitles}
                                    onChange={(e) => setKeywordForTitles(e.target.value)}
                                    placeholder="예: 시간 관리, AI 글쓰기"
                                    className="flex-grow bg-white border border-slate-300 rounded-lg shadow-sm px-4 py-3 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                                />
                                <button
                                    onClick={handleGenerateTitles}
                                    disabled={isGeneratingTitles || !keywordForTitles.trim()}
                                    className="bg-gradient-to-br from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 text-white font-bold py-3 px-4 rounded-lg shadow-lg hover:shadow-indigo-500/30 transition-all duration-300 disabled:from-slate-400 disabled:to-slate-500 disabled:cursor-not-allowed disabled:shadow-none whitespace-nowrap flex items-center justify-center gap-2"
                                >
                                    {isGeneratingTitles ? '생성 중...' : (
                                        catchyTitles.length > 0 ? (
                                            <>
                                                <ArrowPathIcon className="w-5 h-5" />
                                                다시 생성
                                            </>
                                        ) : '제목 생성'
                                    )}
                                </button>
                            </div>
                        </div>

                        {isGeneratingTitles && (
                            <div className="mt-6 p-8 bg-slate-50/70 rounded-xl text-center border border-slate-200/90">
                                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-500 mx-auto"></div>
                                <p className="text-slate-600 mt-4">매력적인 제목을 생성하고 있습니다...</p>
                            </div>
                        )}

                        {titleError && <p className="text-red-500 text-sm mt-4 text-center">{titleError}</p>}
                        
                        {catchyTitles.length > 0 && !isGeneratingTitles && (
                             <div className="mt-8">
                                <h3 className="text-lg font-semibold text-slate-900 mb-4 text-center">👇 마음에 드는 제목을 선택하세요</h3>
                                <div className="flex flex-col gap-3">
                                    {catchyTitles.map((title, index) => (
                                        <button 
                                            key={index}
                                            onClick={() => handleTopicSelect(title)}
                                            className={`w-full text-left p-4 rounded-lg transition-all duration-200 text-slate-700 transform hover:scale-105 ${postOptions.topic === title ? 'bg-indigo-100 ring-2 ring-indigo-500 text-indigo-800 font-semibold' : 'bg-slate-100 hover:bg-indigo-100 border border-transparent hover:border-indigo-300'}`}
                                        >
                                            {title}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </section>
            
            {/* Post Generation Section */}
            <section id="post-generation-section" className="bg-white rounded-xl p-4 sm:p-6 border border-slate-200/80 shadow-lg shadow-slate-200/50">
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-8 h-8 flex items-center justify-center bg-gradient-to-br from-yellow-300 to-orange-400 rounded-full">
                         <SparklesIcon className="w-5 h-5 text-white" />
                    </div>
                    <h2 className="text-xl font-bold text-slate-900">포스트 생성하기</h2>
                </div>
                
                 <div className="mb-6">
                    <label className="block text-sm font-medium text-slate-700 mb-2">포스팅할 블로그 종류</label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-lg bg-slate-100 p-1">
                        {BLOG_TYPES.map(blogType => (
                            <button
                                key={blogType.id}
                                onClick={() => handleOptionChange('blogType', blogType.id)}
                                className={`px-3 py-2 text-sm font-semibold text-center rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-100 focus:ring-indigo-500 ${postOptions.blogType === blogType.id ? 'bg-indigo-600 text-white shadow-sm' : 'hover:bg-slate-200/70 text-slate-700'}`}
                            >
                                {blogType.name}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <div className="space-y-6">
                        <div>
                            <label htmlFor="blog-topic" className="block text-sm font-medium text-slate-700 mb-2">블로그 주제</label>
                            <input
                                type="text"
                                id="blog-topic"
                                placeholder={placeholderTopic}
                                value={postOptions.topic}
                                onChange={(e) => handleOptionChange('topic', e.target.value)}
                                className="w-full bg-slate-50 border border-slate-300 rounded-lg shadow-sm px-4 py-3 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">컬러 테마</label>
                            <div className="flex flex-wrap gap-2">
                                {COLOR_THEMES.map(theme => (
                                    <button
                                        key={theme.name}
                                        onClick={() => handleThemeChange(theme.value)}
                                        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition border-2 ${postOptions.theme === theme.value ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-transparent bg-slate-100 hover:bg-slate-200 text-slate-600'}`}
                                    >
                                        <span className={`w-4 h-4 rounded-full ${theme.color}`}></span>
                                        <span>{theme.name}</span>
                                    </button>
                                ))}
                            </div>
                            {isCustomTheme && (
                                <div className="mt-3">
                                    <input
                                        type="text"
                                        value={customTheme}
                                        onChange={(e) => setCustomTheme(e.target.value)}
                                        placeholder="예: '따뜻한 오렌지' 또는 '#ff6347'"
                                        className="w-full bg-slate-50 border border-slate-300 rounded-lg shadow-sm px-4 py-3 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                                    />
                                </div>
                            )}
                        </div>
                        <div>
                            <label htmlFor="additional-requests" className="block text-sm font-medium text-slate-700 mb-2">기사에 반영할 추가 요청사항</label>
                            <textarea
                                id="additional-requests"
                                rows={3}
                                value={postOptions.requests}
                                onChange={(e) => handleOptionChange('requests', e.target.value)}
                                className="w-full bg-slate-50 border border-slate-300 rounded-lg shadow-sm px-4 py-3 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                            ></textarea>
                        </div>
                    </div>

                    <div className="bg-slate-50 p-6 rounded-xl border border-slate-200/90">
                        <h3 className="text-lg font-semibold text-slate-900 mb-4">고급 옵션</h3>
                        <div className="space-y-4">
                            <CheckboxOption
                                id="main-image"
                                label="대표 이미지 자동 생성"
                                description="AI가 포스트와 어울리는 대표 이미지를 생성합니다."
                                checked={postOptions.advanced.generateMainImage}
                                onChange={e => handleAdvancedOptionChange('generateMainImage', e.target.checked)}
                            />
                            <CheckboxOption
                                id="sub-images"
                                label="본문 서브 이미지 자동 생성"
                                description="AI가 글의 흐름에 맞춰 2개의 이미지를 생성하여 본문에 자동 배치합니다."
                                checked={postOptions.advanced.generateSubImages}
                                onChange={e => handleAdvancedOptionChange('generateSubImages', e.target.checked)}
                            />
                             <CheckboxOption
                                id="interactive-elements"
                                label="인터랙티브 요소 포함"
                                description="독자의 참여를 유도하는 퀴즈, 체크리스트 등을 자동으로 제안하고 포함시킵니다."
                                checked={postOptions.advanced.includeInteractive}
                                onChange={e => handleAdvancedOptionChange('includeInteractive', e.target.checked)}
                            />
                            <div>
                                <h4 className="font-medium text-slate-800 mb-2 text-sm">대표 이미지/썸네일 비율</h4>
                                <div className="flex gap-2">
                                     <button
                                        onClick={() => handleAdvancedOptionChange('aspectRatio', '16:9')}
                                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${postOptions.advanced.aspectRatio === '16:9' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white hover:bg-slate-200/70 border border-slate-300'}`}
                                    >
                                        {ASPECT_RATIOS['16:9']}
                                    </button>
                                     <button
                                        onClick={() => handleAdvancedOptionChange('aspectRatio', '1:1')}
                                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${postOptions.advanced.aspectRatio === '1:1' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white hover:bg-slate-200/70 border border-slate-300'}`}
                                    >
                                        {ASPECT_RATIOS['1:1']}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mt-8 border-t border-slate-200 pt-6">
                    <button 
                        onClick={handleFinalGenerate}
                        disabled={isLoading || !postOptions.topic.trim()}
                        className="w-full flex items-center justify-center gap-3 bg-gradient-to-br from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-bold py-4 px-4 rounded-xl shadow-lg hover:shadow-indigo-500/40 transition-all duration-300 disabled:from-slate-400 disabled:to-slate-500 disabled:cursor-not-allowed disabled:shadow-none text-lg"
                    >
                        <SparklesIcon className="w-6 h-6" />
                        포스트 생성
                    </button>
                </div>
            </section>
        </div>
    );
};

export default PostGenerator;