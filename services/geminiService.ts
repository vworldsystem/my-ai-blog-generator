import { GoogleGenAI, Type, GroundingChunk } from "@google/genai";
import type { PostOptions, GeneratedContent, SerpAnalysisResult } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

export async function generateMainImage(topic: string, theme: string, aspectRatio: '1:1' | '16:9'): Promise<{ imageUrl: string | null; prompt: string, caption: string }> {
  try {
    const model = 'gemini-2.5-flash';
    const imageGenerationModel = 'imagen-4.0-generate-001';

    const promptRequest = `Generate a short, visually descriptive prompt for an image generation AI.
The image should be a high-quality, professional blog post header image.
The blog post is about "${topic}".
The desired theme is "${theme}".
The prompt should be concise and focus on visual elements.
Format the response as a JSON object with a single "prompt" key.`;
    
    const promptResponse = await ai.models.generateContent({
      model: model,
      contents: promptRequest,
      config: {
          responseMimeType: "application/json",
          responseSchema: {
              type: Type.OBJECT,
              properties: {
                  prompt: { type: Type.STRING, description: 'The prompt for the image generation AI.' }
              },
              required: ['prompt']
          }
      }
    });
    const imageContent = JSON.parse(promptResponse.text);
    const imagePrompt = imageContent.prompt;

    if (!imagePrompt) {
        return { imageUrl: null, prompt: 'Prompt generation failed', caption: '' };
    }

    const imageResponse = await ai.models.generateImages({
      model: imageGenerationModel,
      prompt: imagePrompt,
      config: {
        numberOfImages: 1,
        outputMimeType: 'image/jpeg',
        aspectRatio: aspectRatio,
      },
    });

    if (imageResponse.generatedImages && imageResponse.generatedImages.length > 0) {
      const base64ImageBytes = imageResponse.generatedImages[0].image.imageBytes;
      return {
        imageUrl: `data:image/jpeg;base64,${base64ImageBytes}`,
        prompt: imagePrompt,
        caption: ""
      };
    }
    return { imageUrl: null, prompt: imagePrompt, caption: "" };
  } catch (error) {
    console.error("Error generating image:", error);
    return { imageUrl: null, prompt: "Image generation failed.", caption: "" };
  }
}

export async function regenerateImage(prompt: string, aspectRatio: '1:1' | '16:9'): Promise<string | null> {
    try {
        const imageGenerationModel = 'imagen-4.0-generate-001';
        const imageResponse = await ai.models.generateImages({
            model: imageGenerationModel,
            prompt: prompt,
            config: {
                numberOfImages: 1,
                outputMimeType: 'image/jpeg',
                aspectRatio: aspectRatio,
            },
        });

        if (imageResponse.generatedImages && imageResponse.generatedImages.length > 0) {
            const base64ImageBytes = imageResponse.generatedImages[0].image.imageBytes;
            return `data:image/jpeg;base64,${base64ImageBytes}`;
        }
        return null;
    } catch (error) {
        console.error("Error regenerating image:", error);
        return null;
    }
}

async function generateSubImages(topic: string, htmlContent: string, aspectRatio: '1:1' | '16:9'): Promise<{ imageUrl: string | null; prompt: string; caption: string; }[]> {
    try {
        const promptGeneratorModel = 'gemini-2.5-flash';
        const imageGenerationModel = 'imagen-4.0-generate-001';

        const plainTextContent = htmlContent.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').substring(0, 3000);

        const promptRequest = `
            Based on the blog post topic "${topic}" and the following content, generate two distinct image prompts.
            The prompts will be for images to be placed within the blog post.
            
            For each of the two images, create a visually descriptive prompt for an image generation AI. 
            The prompt should be concise, focus on visual elements, and be relevant to the surrounding text. 
            It should result in a high-quality, professional-looking image.

            Blog Content:
            ${plainTextContent}...

            Format your response as a JSON object containing a single key "images", which is an array of two objects. 
            Each object in the array must have a single "prompt" key.
        `;
        
        const promptResponse = await ai.models.generateContent({
            model: promptGeneratorModel,
            contents: promptRequest,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        images: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    prompt: { type: Type.STRING, description: 'A visually descriptive prompt for the image.' }
                                },
                                required: ['prompt']
                            }
                        }
                    },
                    required: ['images']
                }
            }
        });
        
        const imageMetas = JSON.parse(promptResponse.text).images;

        const imagePromises = imageMetas.map(async (meta: { prompt: string }) => {
            if (!meta.prompt) return { imageUrl: null, prompt: "Prompt generation failed.", caption: "" };
            
            const imageResponse = await ai.models.generateImages({
                model: imageGenerationModel,
                prompt: meta.prompt,
                config: {
                    numberOfImages: 1,
                    outputMimeType: 'image/jpeg',
                    aspectRatio: aspectRatio,
                },
            });

            if (imageResponse.generatedImages && imageResponse.generatedImages.length > 0) {
                const base64ImageBytes = imageResponse.generatedImages[0].image.imageBytes;
                return {
                    imageUrl: `data:image/jpeg;base64,${base64ImageBytes}`,
                    prompt: meta.prompt,
                    caption: ""
                };
            }
            return { imageUrl: null, prompt: meta.prompt, caption: "" };
        });

        return Promise.all(imagePromises);

    } catch (error) {
        console.error("Error generating sub-images:", error);
        return [
            { imageUrl: null, prompt: "Sub-image generation failed.", caption: "" },
            { imageUrl: null, prompt: "Sub-image generation failed.", caption: "" }
        ];
    }
}

const getPlatformInstructions = (blogType: PostOptions['blogType']): string => {
    switch (blogType) {
        case 'naver':
            return `
**Target Blog Platform:** Naver Blog (for Naver Shopping Connector Monetization)
**Primary Goal:** To create a persuasive and informative blog post that naturally introduces Naver Shopping products to drive affiliate sales.
**Platform-Specific Guidelines (MUST FOLLOW ALL RULES STRICTLY):**

1.  **Affiliate Disclosure (Mandatory at TOP):**
    *   **You MUST place the affiliate disclosure statement at the very beginning of the HTML output, BEFORE the main title block.**
    *   **Text:** "이 포스팅은 네이버 쇼핑 커넥트 활동의 일환으로, 판매 발생 시 수수료를 제공받습니다."
    *   **Style:** Use a medium font size and red text color. Example: \`<p style="font-size: 15px; color: #dc2626; font-weight: bold; margin-bottom: 24px; text-align: left;">이 포스팅은 네이버 쇼핑 커넥트 활동의 일환으로, 판매 발생 시 수수료를 제공받습니다.</p>\`

2.  **Content Strategy (CRITICAL):**
    *   **Product Recommendations:** The core of the post is to recommend products. Within each body subsection, you MUST naturally introduce and recommend one or more specific, real-world products relevant to the subsection's topic. These products should be things one could find on Naver Shopping.
    *   **Be Specific:** Instead of saying "a good vitamin C supplement," recommend a product like "고려은단 비타민C 1000".
    *   **Persuasive Copy:** Describe the product's benefits and why it's a good choice for the reader. The tone should be helpful and trustworthy, like a genuine recommendation.
    *   **Link Placeholder:** For each recommended product, include a simple text placeholder for the affiliate link, like this: **[네이버 쇼핑에서 자세히 보기]**. Do not use complex HTML buttons. The user will manually add links to this placeholder text.

3.  **Language and Integrity:**
    *   **100% Korean Only:** The entire post must be written in pure Korean.
    *   **Reliable Information:** All information must be accurate and trustworthy.

4.  **Structure and Length:**
    *   **Structure:** Disclosure -> Introduction -> Body (4 to 6 distinct subsections, each recommending products) -> Conclusion.
    *   **Length:** Total length should be between 1,500 and 2,000 characters.
    *   **Body Subsections:** Each body subsection must have its own \`<h3>\` heading and be separated by a styled \`<hr>\` tag like \`<hr style="border:2px solid #HEXCODE;margin:20px 0;">\`.

5.  **HTML Formatting (CRITICAL for Naver Smart Editor):**
    *   **Mobile Readability:** Paragraphs (\`<p>\`) must be short (2-4 sentences max).
    *   **[CRITICAL RULE] Sentence Line Breaks:** Every single sentence, inside every \`<p>\` tag, MUST end with a \`<br>\` tag. Example: \`<p>첫 문장입니다.<br>두 번째 문장입니다.<br></p>\`.
    *   **Emphasis:** Use \`<strong>text</strong>\` or \`<b>text</b>\` for emphasis.
    *   **Visual Elements:** Each section must contain a visually distinct element like a styled table, blockquote, or list to improve readability.

6.  **Image Placement:**
    *   Place the \`[MAIN_IMAGE]\` placeholder in the Introduction.
    *   Place \`[SUB_IMAGE_1]\` and \`[SUB_IMAGE_2]\` placeholders within the body subsections, ideally to showcase the recommended products or concepts.

7.  **Conclusion:**
    *   The conclusion must contain 7-10 relevant hashtags.
`;
        case 'google':
            return `
**Target Blog Platform:** Google Blogger / General Tistory (for SEO and AdSense)
**Platform-Specific Guidelines (Strictly Follow All Rules):**

1.  **Goal: SEO & AdSense Approval:** The primary goal is to create high-quality, long-form content (around 4000 characters or more) that ranks well on Google and is suitable for AdSense approval.
2.  **Language and Tone:**
    *   **Korean:** The post must be written in fluent, professional Korean.
    *   **E-E-A-T Principles:** The content must demonstrate Experience, Expertise, Authoritativeness, and Trustworthiness.
    *   **Tone:** Maintain an informative, expert, and helpful tone. The content should be structured to solve a reader's problem or answer their questions comprehensively.
3.  **Content Requirements:**
    *   **In-Depth and Original:** The content must be detailed, well-researched, and provide unique value. Avoid superficial summaries. Go deeper than competitor posts. Include practical examples, data, or case studies if applicable.
    *   **User-Centric:** Write for the user first, search engine second. The content should be genuinely helpful and answer search intent thoroughly.
4.  **Structure (for SEO):**
    *   **Logical Flow:** The post must have a clear structure:
        - A compelling **Introduction** that hooks the reader and clearly states what the post will cover.
        - A comprehensive **Body** broken into multiple logical sections and sub-sections. Use H2 (\`<h2>\`) for main sections and H3 (\`<h3>\`) for sub-sections.
        - A **Conclusion** that summarizes the key takeaways and provides a final thought or call to action.
    *   **Readability:** Use short paragraphs (3-5 sentences), bullet points (\`<ul>\`), numbered lists (\`<ol>\`), and blockquotes (\`<blockquote>\`) to break up the text and improve readability.
5.  **HTML Formatting:**
    *   **Semantic HTML:** Use HTML tags correctly for their semantic meaning (\`<h1>\`, \`<h2>\`, \`<h3>\`, \`<p>\`, \`<ul>\`, \`<li>\`, \`<strong>\`). This is crucial for Google's crawlers.
    *   **No \`<br>\` Spam:** Unlike Naver, do NOT add \`<br>\` at the end of every sentence. Use standard paragraph formatting.
    *   **Emphasis:** Use \`<strong>\` for important keywords or phrases, but don't overuse it.
6.  **Image Placement:**
    *   Place the \`[MAIN_IMAGE]\` placeholder in the Introduction.
    *   Place \`[SUB_IMAGE_1]\` and \`[SUB_IMAGE_2]\` placeholders logically within the body content to illustrate points and break up text.
`;
        case 'affiliate':
            return `
**Target Blog Platform:** Monetization Blog (e.g., Coupang Partners, Affiliate Marketing)
**Platform-Specific Guidelines (Strictly Follow All Rules):**

1.  **Primary Goal: Drive Conversions:** The main objective is to persuade the reader to click the affiliate links. The content must be highly persuasive while still being informative and trustworthy. Aim for a substantial length (around 4000 characters) to build authority and cover the topic in detail.
2.  **Language and Tone:**
    *   **Korean:** The post must be written in natural, persuasive Korean.
    *   **Tone:** Be an enthusiastic and knowledgeable guide. Build rapport with the reader. Use a tone that says, "I've done the research for you, and here's the best option."
3.  **Content Strategy (Conversion-focused):**
    *   **Structure:** Use proven affiliate content structures like:
        - **"Top 5/10 [Product] Reviews":** List and review multiple products.
        - **"In-Depth [Product] Review":** A deep dive into a single product.
        - **"[Product A] vs [Product B]":** A detailed comparison.
        - **"Ultimate Buying Guide for [Product Category]":** Help the user make an informed decision.
    *   **Build Trust:** Include both pros and cons for products to appear unbiased and trustworthy.
    *   **Problem/Solution:** Frame the content around a problem the reader has and present the affiliate product as the solution.
4.  **HTML Formatting and CTAs:**
    *   **Readability:** Use headings (\`<h2>\`, \`<h3>\`), lists, and short paragraphs. Comparison tables are highly effective for this type of post.
    *   **[CRITICAL] Call to Action (CTA):**
        - Include multiple, clear, and compelling CTAs throughout the post.
        - Affiliate links should be visually distinct. Use a button-like style.
        - **Use this exact placeholder format for links:** \`<a href="#" style="display: inline-block; background-color: #f59e0b; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; margin: 16px 0;">[제품명] 최저가 확인하기</a>\`. You can adapt the style and text, but it must be an anchor tag placeholder.
5.  **Image Placement:**
    *   Place \`[MAIN_IMAGE]\` at the beginning.
    *   Place \`[SUB_IMAGE_1]\` and \`[SUB_IMAGE_2]\` placeholders strategically, often to showcase specific products or features being discussed.
6.  **[MANDATORY] Affiliate Disclosure:**
    *   You MUST include an affiliate disclosure statement at the end of the post, before the final closing remarks.
    *   **Use this exact Korean phrase:** \`<p style="font-size: 12px; color: #888; text-align: center; margin-top: 40px;">이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.</p>\`
`;
        default:
            return '';
    }
};


async function generateHtmlContent(options: PostOptions): Promise<string> {
  const model = 'gemini-2.5-pro';
  const platformInstructions = getPlatformInstructions(options.blogType || 'google');

  const prompt = `
    You are an expert blog post writer specializing in SEO-optimized content for a Korean audience. Your task is to generate a comprehensive, engaging, and well-structured blog post in KOREAN based on the following requirements.
    The output must be a single string of well-formed HTML. This HTML needs to be portable, so all styling must be done with inline CSS in "style" attributes.

    **Topic:** ${options.topic}
    **Theme/Tone:** ${options.theme}
    ${options.requests ? `**Additional Instructions:** ${options.requests}` : ''}
    
    ${platformInstructions}

    **Content Requirements:**
    - The language MUST be Korean.
    - The total length should be substantial, creating a valuable resource for the reader.
    - The content should be SEO-friendly, naturally incorporating keywords related to the topic.
    - The structure must be logical: a captivating introduction, several body sections with clear headings, and a strong conclusion.

    **HTML Formatting and Styling Rules (using inline CSS):**
    - Do not include <html>, <head>, or <body> tags.
    - Use a common, web-safe font stack like 'style="font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol";"'.
    - Base text color should be a dark gray like #333333 for readability on a white background. Line height should be around 1.6.

    - **Main Title Block:** Include a visually appealing block for the title. Example:
      <div style="background-color: #4f46e5; color: white; padding: 24px; border-radius: 8px; margin-bottom: 32px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
        <h2 style="font-size: 28px; font-weight: bold; margin: 0; display: flex; align-items: center; gap: 12px;"><span style="font-size: 24px;">🚀</span> 2025년, 초보를 위한 플랜테리어 시작 가이드</h2>
      </div>
      Replace the title and emoji with ones relevant to the topic: "${options.topic}".
    - **Main Image Placeholder:** Immediately after the title block, insert this exact placeholder: [MAIN_IMAGE]
    - **Section Headings (h3):** Style them with a larger font size, bold weight, and color that matches the theme. Example:
      <h3 style="font-size: 22px; font-weight: bold; color: #3b82f6; margin-top: 40px; margin-bottom: 16px; border-bottom: 2px solid #e0e0e0; padding-bottom: 8px;">섹션 제목</h3>
    - **Callout Blocks:** For important sections like tips or summaries, use a styled callout box. Use a relevant emoji. Example:
      <div style="background-color: #f3f4f6; padding: 24px; border-radius: 8px; margin: 32px 0; border-left: 5px solid #4f46e5;">
        <h3 style="font-size: 20px; font-weight: bold; color: #4f46e5; margin-top: 0; margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">💡 꿀팁: 식물을 키우기 전, ...</h3>
        <p style="color: #4b5563; margin: 0; line-height: 1.6;">...</p>
      </div>
    - **Conclusion Block:** End with a strong, styled conclusion block that encourages action or thought. Example:
      <div style="background-color: #f9fafb; text-align: center; padding: 32px; border-radius: 8px; margin-top: 40px; border: 1px solid #e5e7eb;">
        <h3 style="font-size: 24px; font-weight: bold; color: #111827; margin-top: 0; margin-bottom: 16px; display: flex; align-items: center; justify-content: center; gap: 12px;">🌟 실패 없는 플랜테리어, 초보 필수 식물 5가지</h3>
        <p style="color: #6b7280; max-width: 600px; margin: 0 auto; line-height: 1.6;">...</p>
      </div>
    - **General Content:** Use <p>, <ul>, <ol>, <li>, <strong>, and <em> tags. Ensure paragraphs have 'margin-bottom: 16px'. List items (li) should have some bottom margin too. Style links (<a>) with a theme-appropriate color and 'text-decoration: none;'. On hover, they should have 'text-decoration: underline;'.
    - **Color Theme Adaptation:** The CSS hex colors above use a blue/indigo theme. You MUST adapt these hex codes to match the requested theme: "${options.theme}".
        - If "블루-그레이 (차분하고 전문적인 느낌)": Use main color #475569 (Slate-600) and accents #94a3b8 (Slate-400).
        - If "그린-오렌지 (활기차고 친근한 느낌)": Use main color #16a34a (Green-600) and accents #f97316 (Orange-500).
        - If "퍼플-옐로우 (세련되고 창의적인 느낌)": Use main color #7e22ce (Purple-700) and accents #eab308 (Yellow-500).
        - If "틸-라이트그레이 (안정적이고 현대적인 느낌)": Use main color #0f766e (Teal-700) and accents #d1d5db (Gray-300).
        - If "테라코타-라이트그레이 (따뜻하고 편안한 느낌)": Use main color #c2410c (Orange-700) and accents #d6d3d1 (Stone-300).
        - If "클래식 블루 (신뢰할 수 있고 안정적인 느낌)": Use main color #1d4ed8 (Blue-700) and accents #93c5fd (Blue-300).
        - If "네이처 그린 (생기 있고 조화로운 느낌)": Use main color #15803d (Green-700) and accents #86efac (Green-300).
        - If "로얄 퍼플 (우아하고 독창적인 느낌)": Use main color #6b21a8 (Purple-800) and accents #e9d5ff (Purple-200).
        - If "퓨처 틸 (혁신적이고 활기찬 느낌)": Use main color #0d9488 (Teal-600) and accents #22d3ee (Cyan-400).
        - If "어스 테라코타 (온화하고 견고한 느낌)": Use main color #78350f (Amber-900) and accents #a8a29e (Stone-400).
        - If the theme is custom (like "따뜻한 오렌지"), interpret it and choose appropriate hex color codes. For "따뜻한 오렌지", use colors like #f97316. Be creative but consistent.
    - Ensure all HTML tags are properly closed.

    ${options.advanced.generateSubImages ? `
**Sub-Image Placement:**
- Strategically place exactly two sub-image placeholders, [SUB_IMAGE_1] and [SUB_IMAGE_2], within the content.
- Place them where an image would best illustrate a point or break up a long block of text.
- Do NOT create <img> tags. Just use the placeholder text, e.g., <p>[SUB_IMAGE_1]</p>.
` : ''}
    ${options.advanced.includeInteractive ? `
**Interactive Element:**
- At the end of the post, before the conclusion, include a simple interactive element. This could be a short quiz with 2-3 multiple-choice questions or a "Food for Thought" section with thought-provoking questions for the reader to comment on.
- Wrap this section in a styled div with the id "interactive-element".
` : ''}

    Now, generate the complete HTML for the blog post.
  `;
  const response = await ai.models.generateContent({
    model: model,
    contents: prompt
  });
  return response.text.trim();
}

async function generateSocialPosts(topic: string, blogContent: string): Promise<{ instagram: string; threads: string; facebook: string; x: string; }> {
    const model = 'gemini-2.5-flash';
    const prompt = `
        Based on the blog post topic "${topic}" and its content below, create FOUR social media posts to promote it.
        For all posts, be concise, engaging, and highlight the single most important takeaway from the blog post. Use emojis to increase engagement.

        1.  **An Instagram post:** Focus on a visually appealing description for a photo. End with a question and include 5-7 relevant hashtags.
        2.  **A Threads post:** Short, conversational, and designed to start a discussion. Use 1-2 hashtags.
        3.  **A Facebook post:** A few sentences long, and end with a question to encourage comments. Include 2-3 relevant hashtags.
        4.  **An X (Twitter) post:** Very concise, under 280 characters, with a strong hook. Include 2-3 relevant hashtags.

        **Blog Content:**
        ${blogContent.replace(/<[^>]+>/g, ' ').substring(0, 1500)}... 

        **Format your response as a JSON object like this:**
        {
          "instagram": "Your generated Instagram post content here.",
          "threads": "Your generated Threads post content here.",
          "facebook": "Your generated Facebook post content here.",
          "x": "Your generated X post content here."
        }
    `;

    try {
        const response = await ai.models.generateContent({
            model: model,
            contents: prompt,
            config: {
                responseMimeType: "application/json"
            }
        });
        const cleanedText = response.text.replace(/```json/g, '').replace(/```/g, '').trim();
        const posts = JSON.parse(cleanedText);
        return posts;
    } catch (error) {
        console.error("Error generating social posts:", error);
        return { 
            instagram: "Failed to generate Instagram post.",
            threads: "Failed to generate Threads post.",
            facebook: "Failed to generate Facebook post.", 
            x: "Failed to generate X post." 
        };
    }
}

export async function generateTopicIdeas(category: string): Promise<string[]> {
    const model = 'gemini-2.5-flash';
    const prompt = `당신은 최신 트렌드에 밝은 블로그 콘텐츠 기획자입니다. '${category}' 카테고리에 대한 흥미로운 블로그 포스팅 주제 10개를 제안해주세요.`;

    try {
        const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        topics: {
                            type: Type.ARRAY,
                            description: 'A list of 10 blog topic ideas.',
                            items: {
                                type: Type.STRING
                            }
                        }
                    },
                    required: ['topics']
                }
            }
        });
        const result = JSON.parse(response.text);
        return result.topics || [];
    } catch (error) {
        console.error("Error generating topic ideas:", error);
        throw new Error("Failed to generate topic ideas.");
    }
}

export async function analyzeSerp(keyword: string): Promise<SerpAnalysisResult> {
    const model = 'gemini-2.5-pro';
    const prompt = `
        You are an expert SEO analyst for Korean blogs. Your task is to analyze the top-ranking blog posts for a given keyword using Google Search and provide actionable insights.

        **Keyword:** "${keyword}"

        **Instructions:**
        1.  Perform a Google search for the keyword.
        2.  Analyze the content, structure, and angle of the top 3-5 ranking blog posts.
        3.  Based on your analysis, determine the primary search intent (e.g., informational, commercial, transactional).
        4.  Identify the most common topics, subheadings, and questions answered in these posts.
        5.  Provide concrete suggestions for creating a new blog post that can outperform the current top results. This should include unique angles, additional information to include, or a better structure.

        **Output Format:**
        Your response MUST be a single, well-formed JSON object. Do not include any text before or after the JSON object. Do not use markdown backticks.

        Example JSON structure:
        {
          "searchIntent": "Provide a comprehensive guide for beginners on how to choose and care for houseplants.",
          "commonTopics": [
            "Best plants for beginners",
            "Watering and sunlight tips",
            "Common mistakes to avoid",
            "Choosing the right pot and soil",
            "Dealing with pests"
          ],
          "contentSuggestions": "Create a more visually appealing post with a step-by-step infographic for potting a new plant. Include a printable care checklist for the top 5 beginner plants. Add a section on pet-safe houseplants, which is a common concern not fully addressed by competitors."
        }
    `;

    try {
        const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
                tools: [{ googleSearch: {} }],
            },
        });

        const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks
            ?.map((chunk: GroundingChunk) => {
                if (chunk.web) {
                    return {
                        title: chunk.web.title || 'Unknown Title',
                        uri: chunk.web.uri || '#',
                    };
                }
                return null;
            })
            .filter((source): source is { title: string; uri: string } => source !== null)
            // Deduplicate sources based on URI
            .reduce((acc, current) => {
                if (!acc.find(item => item.uri === current.uri)) {
                    acc.push(current);
                }
                return acc;
            }, [] as { title: string; uri: string }[]);

        const resultJson = JSON.parse(response.text);

        return {
            ...resultJson,
            sources: sources || [],
        };

    } catch (error) {
        console.error("Error analyzing SERP:", error);
        throw new Error(`Failed to analyze SERP for keyword "${keyword}". The model may have returned an unexpected format.`);
    }
}

export async function generateCatchyTitles(keyword: string): Promise<string[]> {
    const model = 'gemini-2.5-flash';
    const prompt = `당신은 전문 카피라이터이자 SEO 전문가입니다. 주어진 핵심 키워드를 바탕으로 사람들의 클릭을 유도할 만한 매력적이고 SEO에 최적화된 블로그 포스팅 제목 5개를 한국어로 생성해주세요.

핵심 키워드: "${keyword}"

결과는 반드시 JSON 형식이어야 하며, 'titles'라는 키를 가진 문자열 배열이어야 합니다. 다른 설명은 추가하지 마세요.`;

    try {
        const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        titles: {
                            type: Type.ARRAY,
                            description: 'A list of 5 catchy blog titles.',
                            items: {
                                type: Type.STRING
                            }
                        }
                    },
                    required: ['titles']
                }
            }
        });
        const result = JSON.parse(response.text);
        return result.titles || [];
    } catch (error) {
        console.error("Error generating catchy titles:", error);
        throw new Error("Failed to generate catchy titles.");
    }
}


export const generateBlogContent = async (options: PostOptions): Promise<GeneratedContent> => {
  const htmlContentPromise = generateHtmlContent(options);

  const mainImagePromise = options.advanced.generateMainImage
    ? generateMainImage(options.topic, options.theme, options.advanced.aspectRatio)
    : Promise.resolve({ imageUrl: null, prompt: "Image generation skipped.", caption: "" });

  let htmlContent = await htmlContentPromise;

  const subImagesPromise = options.advanced.generateSubImages
    ? generateSubImages(options.topic, htmlContent, options.advanced.aspectRatio)
    : Promise.resolve([]);

  const socialPostsPromise = generateSocialPosts(options.topic, htmlContent);

  const [{ imageUrl: mainImageUrl, prompt: mainImagePrompt, caption: mainImageCaption }, subImages, socialPosts] = await Promise.all([
    mainImagePromise,
    subImagesPromise,
    socialPostsPromise,
  ]);
  
  if (options.blogType !== 'naver') {
    if (options.advanced.generateMainImage && mainImageUrl) {
        const placeholder = '[MAIN_IMAGE]';
        const altText = mainImagePrompt.substring(0, 150).replace(/"/g, "'");
        const imgTag = `<figure style="margin: 32px 0; display: flex; flex-direction: column; align-items: center;"><img src="${mainImageUrl}" alt="${altText}" style="border-radius: 8px; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05); max-width: 100%; height: auto;" /></figure>`;
        htmlContent = htmlContent.replace(placeholder, imgTag);
    }
    htmlContent = htmlContent.replace(/\[MAIN_IMAGE\]/g, ''); // Clean up any unreplaced placeholders

    if (options.advanced.generateSubImages && subImages.length > 0) {
      subImages.forEach((image, index) => {
        if (image.imageUrl) {
          const placeholder = `[SUB_IMAGE_${index + 1}]`;
          const altText = image.prompt.substring(0, 150).replace(/"/g, "'");
          const imgTag = `<figure style="margin: 32px 0; display: flex; flex-direction: column; align-items: center;"><img src="${image.imageUrl}" alt="${altText}" style="border-radius: 8px; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05); max-width: 80%; height: auto;" /></figure>`;
          htmlContent = htmlContent.replace(placeholder, imgTag);
        }
      });
      htmlContent = htmlContent.replace(/<p>\[SUB_IMAGE_\d+\]<\/p>/g, '');
      htmlContent = htmlContent.replace(/\[SUB_IMAGE_\d+\]/g, '');
    }
  }
  
  // Clean up markdown fences just in case
  htmlContent = htmlContent.replace(/^```html\n/, '').replace(/\n```$/, '').trim();

  return {
    htmlContent,
    mainImageUrl,
    mainImagePrompt,
    mainImageCaption,
    subImages,
    socialPosts,
    aspectRatio: options.advanced.aspectRatio,
  };
};