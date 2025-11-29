


import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import type { PostOptions, GeneratedContent } from './types';
import { generateBlogContent, regenerateImage } from './services/geminiService';
import { ClipboardIcon, CheckIcon, ArrowPathIcon, CodeBracketIcon, MarkdownIcon, PencilIcon, ArrowDownTrayIcon } from './components/Icons';
import PostGenerator from './components/PostGenerator';

const App: React.FC = () => {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [generatedContent, setGeneratedContent] = useState<GeneratedContent | null>(null);

    const handleGenerate = async (options: PostOptions) => {
        setIsLoading(true);
        setError(null);
        setGeneratedContent(null);
        try {
            const content = await generateBlogContent(options);
            setGeneratedContent(content);
        } catch (err) {
            console.error(err);
            setError(err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleReset = () => {
        setGeneratedContent(null);
        setError(null);
    };

    return (
        <div className="min-h-screen bg-slate-100 text-slate-800 font-sans">
            <div className="container mx-auto p-4 sm:p-6 md:p-8">
                <Header />
                <main className="mt-8">
                    <PostGenerator onGeneratePost={handleGenerate} isLoading={isLoading} />
                    
                    {isLoading && <LoadingSpinner />}
                    {error && <ErrorMessage message={error} />}
                    
                    {!isLoading && !error && !generatedContent && (
                        <div className="text-center p-8 bg-white rounded-xl mt-8 border border-slate-200 flex flex-col items-center justify-center aspect-square max-w-2xl mx-auto">
                            <p className="text-xl text-slate-500">📝 여기에 블로그 본문이 생성됩니다.</p>
                            <p className="text-sm text-slate-400 mt-2">위 옵션을 설정하고 '포스트 생성' 버튼을 눌러주세요.</p>
                        </div>
                    )}

                    {generatedContent && !isLoading && !error && (
                        <GeneratedPostDisplay 
                            content={generatedContent} 
                            onReset={handleReset} 
                            onUpdateContent={setGeneratedContent}
                        />
                    )}
                </main>
            </div>
        </div>
    );
};

const Header: React.FC = () => {
    const [title, setTitle] = useState('GrewPost');
    const [isEditing, setIsEditing] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (isEditing) {
            inputRef.current?.focus();
            inputRef.current?.select();
        }
    }, [isEditing]);

    const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setTitle(e.target.value);
    };

    const handleTitleBlur = () => {
        if (title.trim() === '') {
            setTitle('GrewPost'); // Reset if empty
        }
        setIsEditing(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' || e.key === 'Escape') {
            inputRef.current?.blur();
        }
    };
    
    return (
        <header className="text-center">
            <div className="flex justify-between items-center">
                <div className="w-6"></div> {/* Spacer */}
                
                <div 
                    className="flex items-center justify-center gap-2 cursor-pointer p-2 rounded-md hover:bg-slate-200/50 transition-colors"
                    onClick={() => !isEditing && setIsEditing(true)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !isEditing) setIsEditing(true); }}
                    aria-label="Edit title"
                >
                    {isEditing ? (
                        <input
                            ref={inputRef}
                            type="text"
                            value={title}
                            onChange={handleTitleChange}
                            onBlur={handleTitleBlur}
                            onKeyDown={handleKeyDown}
                            className="text-3xl md:text-4xl font-bold text-slate-900 bg-transparent border-b-2 border-indigo-500 outline-none text-center"
                            size={Math.max(10, title.length)}
                        />
                    ) : (
                        <>
                            <h1 className="text-3xl md:text-4xl font-bold text-slate-900">{title}</h1>
                            <PencilIcon className="w-6 h-6 text-slate-400" />
                        </>
                    )}
                </div>

                <button className="text-slate-500 hover:text-slate-800" aria-label="Bookmark">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.5 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0Z" />
                    </svg>
                </button>
            </div>
            <p className="mt-2 text-slate-600 max-w-3xl mx-auto">버튼 클릭 한 번으로 SEO에 최적화된 블로그 포스트를 자동으로 완성하세요.</p>
        </header>
    );
};

const LoadingSpinner: React.FC = () => (
    <div className="text-center p-12 bg-white/80 rounded-xl mt-8">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-indigo-500 mx-auto"></div>
        <p className="mt-4 text-lg text-slate-700">콘텐츠를 생성하는 중입니다... 잠시만 기다려주세요.</p>
        <p className="text-sm text-slate-500">이미지 생성에는 최대 1분까지 소요될 수 있습니다.</p>
    </div>
);

const ErrorMessage: React.FC<{ message: string }> = ({ message }) => (
    <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg mt-8" role="alert">
        <strong className="font-bold">오류: </strong>
        <span className="block sm:inline">{message}</span>
    </div>
);

interface GeneratedPostDisplayProps {
    content: GeneratedContent;
    onReset: () => void;
    onUpdateContent: (newContent: GeneratedContent) => void;
}

const GeneratedPostDisplay: React.FC<GeneratedPostDisplayProps> = ({ content, onReset, onUpdateContent }) => {
    const [view, setView] = useState<'preview' | 'html'>('preview');
    const [copySuccess, setCopySuccess] = useState('');
    const [regeneratingId, setRegeneratingId] = useState<string | null>(null);

    const characterCount = useMemo(() => 
        content.htmlContent.replace(/<[^>]+>/g, '').replace(/\s/g, '').length, 
        [content.htmlContent]
    );

    const interactiveCode = useMemo(() => {
        if (typeof document !== 'undefined' && content.htmlContent.includes('id="interactive-element"')) {
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = content.htmlContent;
            const interactiveEl = tempDiv.querySelector('#interactive-element');
            return interactiveEl ? interactiveEl.outerHTML : null;
        }
        return null;
    }, [content.htmlContent]);

    const handleCopy = useCallback((text: string | null, type: string) => {
        if (!text) return;
        navigator.clipboard.writeText(text).then(() => {
            setCopySuccess(type);
            setTimeout(() => setCopySuccess(''), 2000);
        });
    }, []);

    const htmlToMarkdown = useCallback((html: string): string => {
        let markdown = html;
        markdown = markdown.replace(/<div[^>]*class=".*?bg-indigo-600.*?">.*?<h2[^>]*>(.*?)<\/h2>.*?<\/div>/is, '# $1\n\n');
        markdown = markdown.replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n');
        markdown = markdown.replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n');
        markdown = markdown.replace(/<strong>(.*?)<\/strong>/gi, '**$1**');
        markdown = markdown.replace(/<em>(.*?)<\/em>/gi, '*$1*');
        markdown = markdown.replace(/<ul>/gi, '').replace(/<\/ul>/gi, '');
        markdown = markdown.replace(/<ol>/gi, '').replace(/<\/ol>/gi, '');
        markdown = markdown.replace(/<li>(.*?)<\/li>/gi, '- $1\n');
        markdown = markdown.replace(/<a href="(.*?)"[^>]*>(.*?)<\/a>/gi, '[$2]($1)');
        markdown = markdown.replace(/<figure.*?>.*?<img src="(.*?)" alt="(.*?)".*?figcaption.*?>(.*?)<\/figcaption>.*?<\/figure>/is, '![$2]($1)\n\n*$3*\n\n');
        markdown = markdown.replace(/<img src="(.*?)" alt="(.*?)".*?>/gi, '![$2]($1)\n\n');
        markdown = markdown.replace(/<br\s*\/?>/gi, '\n');
        markdown = markdown.replace(/<[^>]+>/g, '').trim();
        markdown = markdown.replace(/(\n\s*){3,}/g, '\n\n');
        return markdown;
    }, []);

    const handleRegenerateImage = async (target: 'main' | number, prompt: string) => {
        const id = target === 'main' ? 'main' : `sub-${target}`;
        setRegeneratingId(id);
        try {
            const newImageUrl = await regenerateImage(prompt, content.aspectRatio);
            if (newImageUrl) {
                const newContent = { ...content };
                if (target === 'main') {
                    if (newContent.mainImageUrl && newContent.htmlContent.includes(newContent.mainImageUrl)) {
                        newContent.htmlContent = newContent.htmlContent.replace(newContent.mainImageUrl, newImageUrl);
                    }
                    newContent.mainImageUrl = newImageUrl;
                } else {
                    const index = target as number;
                    const oldUrl = newContent.subImages[index].imageUrl;
                    if (oldUrl && newContent.htmlContent.includes(oldUrl)) {
                        newContent.htmlContent = newContent.htmlContent.replace(oldUrl, newImageUrl);
                    }
                    newContent.subImages[index].imageUrl = newImageUrl;
                }
                onUpdateContent(newContent);
            } else {
                alert('이미지 재생성에 실패했습니다.');
            }
        } catch (e) {
            console.error("Failed to regenerate", e);
            alert("이미지 재생성 중 오류가 발생했습니다.");
        } finally {
            setRegeneratingId(null);
        }
    };

    return (
        <div className="space-y-8 mt-8 border-t-2 border-slate-200 pt-8">
            <div className="flex justify-between items-center">
                <h2 className="text-3xl font-bold text-slate-900">생성된 콘텐츠</h2>
                <button
                    onClick={onReset}
                    className="flex items-center justify-center gap-2 bg-slate-600 hover:bg-slate-700 text-white font-bold py-2 px-4 rounded-lg shadow-lg transition"
                    aria-label="Create new post"
                >
                    <ArrowPathIcon className="w-5 h-5"/>
                    <span>새 포스트 작성</span>
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden flex flex-col">
                    <div className="flex flex-wrap justify-between items-center p-3 bg-slate-50 border-b border-slate-200 gap-2">
                        <div className="flex items-center">
                            <button onClick={() => setView('preview')} className={`px-3 py-1.5 text-sm font-bold rounded-md transition-colors ${view === 'preview' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-200'}`}>
                                미리보기
                            </button>
                            <button onClick={() => setView('html')} className={`px-3 py-1.5 text-sm font-bold rounded-md ml-2 transition-colors ${view === 'html' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-200'}`}>
                                HTML
                            </button>
                            <span className="text-xs text-slate-500 ml-4 border-l border-slate-300 pl-4">글자수(공백제외): {characterCount.toLocaleString()}자</span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                           {interactiveCode && (
                                <button
                                    onClick={() => handleCopy(interactiveCode, '인터랙티브 코드')}
                                    className={`flex items-center gap-1.5 text-xs font-semibold py-2 px-3 rounded-md transition ${copySuccess === '인터랙티브 코드' ? 'bg-emerald-500 text-white' : 'bg-slate-200 hover:bg-slate-300 text-slate-700'}`}
                                >
                                    {copySuccess === '인터랙티브 코드' ? <CheckIcon className="w-4 h-4" /> : <CodeBracketIcon className="w-4 h-4" />}
                                    <span>{copySuccess === '인터랙티브 코드' ? '복사 완료' : '인터랙티브 코드'}</span>
                                </button>
                            )}
                             <button
                                onClick={() => handleCopy(content.htmlContent, 'HTML 복사')}
                                className={`flex items-center gap-1.5 text-sm font-semibold py-2 px-3 rounded-md transition text-white ${copySuccess === 'HTML 복사' ? 'bg-emerald-500' : 'bg-green-600 hover:bg-green-700'}`}
                            >
                                {copySuccess === 'HTML 복사' ? <CheckIcon className="w-4 h-4" /> : <ClipboardIcon className="w-4 h-4"/>}
                                <span>{copySuccess === 'HTML 복사' ? '복사 완료!' : 'HTML 복사'}</span>
                            </button>
                             <button
                                onClick={() => handleCopy(htmlToMarkdown(content.htmlContent), '마크다운 복사')}
                                className={`flex items-center gap-2 text-sm font-semibold py-2 px-3 rounded-md transition text-white ${copySuccess === '마크다운 복사' ? 'bg-emerald-500' : 'bg-indigo-600 hover:bg-indigo-700'}`}
                            >
                                {copySuccess === '마크다운 복사' ? <CheckIcon className="w-4 h-4" /> : <MarkdownIcon className="w-4 h-4" />}
                                <span>{copySuccess === '마크다운 복사' ? '복사 완료!' : '마크다운 복사'}</span>
                            </button>
                        </div>
                    </div>
                    
                    <div className={`p-6 overflow-y-auto flex-grow ${view === 'preview' ? 'bg-white' : ''}`}>
                        {view === 'preview' ? (
                            <div className="prose max-w-none prose-p:text-slate-800 prose-li:text-slate-800 prose-headings:text-cyan-600 prose-strong:text-slate-900 prose-a:text-indigo-600"
                                 dangerouslySetInnerHTML={{ __html: content.htmlContent }}
                            />
                        ) : (
                            <pre className="text-sm bg-slate-900 p-4 rounded-md overflow-x-auto"><code className="language-html text-white whitespace-pre-wrap break-words">{content.htmlContent}</code></pre>
                        )}
                    </div>
                </div>

                <div className="space-y-6">
                    <Card title={`대표 이미지 (${content.aspectRatio})`}>
                        {content.mainImageUrl ? (
                            <div className="space-y-3">
                                <img src={content.mainImageUrl} alt={content.mainImagePrompt} className="rounded-lg w-full shadow-sm"/>
                                <p className="text-xs text-slate-500"><strong>프롬프트:</strong> {content.mainImagePrompt}</p>
                                <div className="flex gap-2 mt-2">
                                    <a 
                                        href={content.mainImageUrl} 
                                        download={`main-image-${Date.now()}.jpg`}
                                        className="flex-1 flex items-center justify-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2 px-3 rounded-md text-sm font-medium transition"
                                    >
                                        <ArrowDownTrayIcon className="w-4 h-4" /> 다운로드
                                    </a>
                                    <button
                                        onClick={() => handleRegenerateImage('main', content.mainImagePrompt)}
                                        disabled={regeneratingId === 'main'}
                                        className="flex-1 flex items-center justify-center gap-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 py-2 px-3 rounded-md text-sm font-medium transition disabled:opacity-50"
                                    >
                                        {regeneratingId === 'main' ? (
                                            <div className="animate-spin h-4 w-4 border-2 border-indigo-600 border-t-transparent rounded-full"></div>
                                        ) : (
                                            <ArrowPathIcon className="w-4 h-4" />
                                        )}
                                        재생성
                                    </button>
                                </div>
                            </div>
                        ) : <p className="text-sm text-slate-500">대표 이미지가 생성되지 않았습니다.</p>}
                    </Card>
                    {content.subImages && content.subImages.filter(img => img.imageUrl).length > 0 && (
                        <Card title={`본문 삽입용 이미지 (${content.aspectRatio})`}>
                            {content.subImages.map((image, index) => (
                                image.imageUrl && (
                                    <div key={index} className="mb-6 last:mb-0 p-3 bg-slate-50 rounded-lg border border-slate-100">
                                        <img src={image.imageUrl} alt={image.prompt} className="rounded-lg w-full shadow-sm mb-2"/>
                                        <p className="text-xs text-slate-500 mb-2"><strong>프롬프트:</strong> {image.prompt}</p>
                                        <div className="flex gap-2">
                                            <a 
                                                href={image.imageUrl} 
                                                download={`sub-image-${index + 1}-${Date.now()}.jpg`}
                                                className="flex-1 flex items-center justify-center gap-1 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 py-1.5 px-3 rounded-md text-xs font-medium transition"
                                            >
                                                <ArrowDownTrayIcon className="w-3 h-3" /> 다운로드
                                            </a>
                                            <button
                                                onClick={() => handleRegenerateImage(index, image.prompt)}
                                                disabled={regeneratingId === `sub-${index}`}
                                                className="flex-1 flex items-center justify-center gap-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 py-1.5 px-3 rounded-md text-xs font-medium transition disabled:opacity-50"
                                            >
                                                {regeneratingId === `sub-${index}` ? (
                                                    <div className="animate-spin h-3 w-3 border-2 border-indigo-600 border-t-transparent rounded-full"></div>
                                                ) : (
                                                    <ArrowPathIcon className="w-3 h-3" />
                                                )}
                                                재생성
                                            </button>
                                        </div>
                                    </div>
                                )
                            ))}
                        </Card>
                    )}
                </div>
            </div>

            <div className="mt-4">
                <h3 className="text-2xl font-bold text-slate-900 mb-4">소셜 미디어 포스트</h3>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card title="Instagram">
                        <SocialPost content={content.socialPosts.instagram} />
                    </Card>
                    <Card title="Threads">
                         <SocialPost content={content.socialPosts.threads} />
                    </Card>
                     <Card title="Facebook">
                        <SocialPost content={content.socialPosts.facebook} />
                    </Card>
                    <Card title="X (Twitter)">
                         <SocialPost content={content.socialPosts.x} />
                    </Card>
                </div>
            </div>
        </div>
    );
};

const Card: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="bg-white rounded-xl p-4 shadow-md border border-slate-200 flex flex-col">
        <h3 className="text-xl font-semibold text-slate-900 mb-3">{title}</h3>
        <div className="flex-grow">{children}</div>
    </div>
);

const SocialPost: React.FC<{ content: string }> = ({ content }) => {
    const [copied, setCopied] = useState(false);

    const handleCopy = useCallback(() => {
        navigator.clipboard.writeText(content).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    }, [content]);

    return (
        <div>
            <p className="text-sm bg-slate-100 p-3 rounded-md text-slate-700 mb-2 whitespace-pre-wrap">{content}</p>
            <div className="text-right">
                <button
                    onClick={handleCopy}
                    className="text-slate-500 hover:text-slate-800 transition p-1 rounded-md text-xs font-semibold flex items-center gap-1 ml-auto"
                    aria-label="Copy social post"
                >
                    {copied ? (
                        <>
                            <CheckIcon className="w-3 h-3 text-green-400" />
                            <span>복사 완료!</span>
                        </>
                    ) : (
                        <>
                            <ClipboardIcon className="w-3 h-3" />
                            <span>복사</span>
                        </>
                    )}
                </button>
            </div>
        </div>
    );
};

export default App;