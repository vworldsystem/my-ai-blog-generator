
export interface PostOptions {
  topic: string;
  theme: string;
  requests: string;
  blogType: 'naver' | 'google' | 'affiliate';
  advanced: {
    generateMainImage: boolean;
    generateSubImages: boolean;
    aspectRatio: '16:9' | '1:1';
    includeInteractive: boolean;
  };
}

export interface GeneratedContent {
  htmlContent: string;
  mainImageUrl: string | null;
  mainImagePrompt: string;
  mainImageCaption: string;
  subImages: {
    imageUrl: string | null;
    prompt: string;
    caption: string;
  }[];
  socialPosts: {
    instagram: string;
    threads: string;
    facebook: string;
    x: string;
  };
  aspectRatio: '16:9' | '1:1';
}

export interface SerpAnalysisResult {
  searchIntent: string;
  commonTopics: string[];
  contentSuggestions: string;
  sources: {
    title: string;
    uri: string;
  }[];
}