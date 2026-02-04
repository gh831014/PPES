import { GoogleGenAI } from "@google/genai";
import { PlanningData, SystemScope, Industry, AIConfig, AIProvider } from "../types";

let currentConfig: AIConfig = {
  provider: AIProvider.GEMINI,
  apiKey: process.env.API_KEY || '',
};

export const setAIConfig = (config: AIConfig) => {
  currentConfig = config;
};

// Helper to remove code fences
const cleanText = (text: string) => {
  return text.replace(/^```(markdown|json)?/gm, '').replace(/^```/gm, '').trim();
};

const getGeminiClient = () => {
  return new GoogleGenAI({ apiKey: currentConfig.apiKey });
};

// Qwen (OpenAI Compatible) Fetch Wrapper
const callQwen = async (messages: any[], model: string = "qwen-plus") => {
  const endpoint = `${currentConfig.endpoint?.replace(/\/+$/, '')}/chat/completions`;
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${currentConfig.apiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: messages,
        stream: false
      })
    });
    
    if (!response.ok) {
        const err = await response.text();
        throw new Error(`Qwen API Error: ${response.status} - ${err}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || "";
  } catch (error) {
    console.error("Qwen Call Error:", error);
    throw error;
  }
};

export const checkAIConnection = async (): Promise<boolean> => {
  try {
    if (currentConfig.provider === AIProvider.GEMINI) {
      const ai = getGeminiClient();
      await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts: [{ text: "Ping" }] }
      });
    } else {
      await callQwen([{ role: "user", content: "Ping" }]);
    }
    return true;
  } catch (e) {
    console.error("AI Connection Failed:", e);
    return false;
  }
};

export const analyzeArchitectureImage = async (
  base64Image: string,
  scopes: SystemScope[]
): Promise<string> => {
  const scopesStr = scopes.join('、');
  const prompt = `请分析这张系统架构图。重点关注该图涵盖的以下业务领域：[${scopesStr}]。
            描述图中显示的关键模块、数据流转和技术组件。
            请使用清晰、结构化的 Markdown 列表格式输出中文结果。`;

  try {
    if (currentConfig.provider === AIProvider.QWEN) {
        // Qwen-VL Implementation
        return await callQwen([
            {
                role: "user",
                content: [
                    { type: "text", text: prompt },
                    { type: "image_url", image_url: { url: `data:image/png;base64,${base64Image}` } }
                ]
            }
        ], "qwen-vl-plus"); // Force VL model for image
    }

    // Default Gemini
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { inlineData: { data: base64Image, mimeType: 'image/png' } },
          { text: prompt },
        ],
      },
    });
    return response.text || "无法解析图片内容。";
  } catch (error) {
    console.error("Image Analysis Error:", error);
    return "架构图解析失败。请确保您使用的模型支持视觉能力 (Gemini 或 Qwen-VL)。";
  }
};

export const refineBusinessValue = async (
  currentValue: string,
  contextFilesContent: string,
  industry: Industry
): Promise<string> => {
  const systemPrompt = `角色：资深产品经理。任务：基于提供的上下文文件和行业标准，润色并扩展“业务价值”描述。`;
  const userPrompt = `
        所属行业：${industry}
        当前草稿： "${currentValue}"
        上传文档上下文：${contextFilesContent.slice(0, 10000)}
        输出：一段简练、高影响力的中文业务价值陈述（不超过50字），强调可量化的收益（ROI、效率、收入）。`;

  try {
    if (currentConfig.provider === AIProvider.QWEN) {
      return await callQwen([
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ]);
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `${systemPrompt}\n${userPrompt}`,
    });
    return response.text || currentValue;
  } catch (error) {
    console.error("Value Refinement Error:", error);
    return currentValue;
  }
};

export const suggestRoadmapModules = async (
  architectureMarkdown: string,
  scopes: SystemScope[]
): Promise<{ moduleName: string; milestone: string }[]> => {
  const prompt = `
        基于以下系统架构描述，识别需要构建的 3-5 个核心产品模块。
        为每个模块建议一个代表可用版本的关键“里程碑”。
        
        架构背景：
        ${architectureMarkdown}
        
        系统范围：${scopes.join(', ')}
        
        请返回 JSON 数组格式，内容必须为中文：[{"moduleName": "...", "milestone": "..."}]`;

  try {
    let text = "";
    if (currentConfig.provider === AIProvider.QWEN) {
      text = await callQwen([{ role: "user", content: prompt }]);
    } else {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: { responseMimeType: 'application/json' }
      });
      text = response.text || "";
    }

    return JSON.parse(cleanText(text) || '[]');
  } catch (error) {
    console.error("Roadmap Error:", error);
    return [];
  }
};

const formatCompetitorTable = (data: PlanningData): string => {
  if (!data.competitorHeaders || data.competitorRows.length === 0) return "";
  
  const headerRow = `| ${data.competitorHeaders.join(' | ')} |`;
  const separatorRow = `| ${data.competitorHeaders.map(() => '---').join(' | ')} |`;
  const rows = data.competitorRows.map(row => {
      const safeData = data.competitorHeaders.map((_, i) => (row.data[i] || '').replace(/\n/g, '<br>'));
      return `| ${safeData.join(' | ')} |`;
  }).join('\n');
  
  return `
${headerRow}
${separatorRow}
${rows}
`;
};

export const generateFullDocumentPreview = async (data: PlanningData): Promise<string> => {
  const competitorTableMd = formatCompetitorTable(data);
  
  // Construct a clear instruction set for the AI
  const prompt = `
      扮演资深产品架构师。请用 Markdown 编写一份专业的产品规划文档（中文）。
      **必须严格遵守以下目录结构和内容要求，不要遗漏任何章节**。

      **输入信息**:
      - 项目名称: ${data.projectName}
      - 行业: ${data.industry}
      - 系统范围: ${data.scopes.join(', ')}

      **章节一：背景介绍**
      - 结合系统范围、行业和项目名称，描述项目的背景、范围及建设重点。

      **章节二：产品架构规划蓝图**
      - 必须针对**每一张**架构图单独进行描述。
      - 我提供了 ${data.architecture.length} 张架构图的上下文。
      - 针对第 N 张图（N从0开始），请在描述前插入占位符 "{{ARCH_IMAGE_N}}"。
      - 每一张图的描述需要扩写：包含覆盖的系统范围、核心模块、逻辑链路及带来的业务能力价值。
      - 架构图输入数据如下：
      ${data.architecture.map((a, idx) => `[第${idx}张图] 范围: ${a.scopes.join(', ')}\n原始描述: ${a.description}`).join('\n\n')}

      **章节三：产品规划分析**
      **3.1 业务关注重点及内部发现的缺失点**
      - 基于以下梳理的业务场景进行扩写补充，分析当前的业务重点和痛点。
      ${data.scenarios.map(s => `- 场景: ${s.processNode}, 角色: ${s.role}, 期望: ${s.capability}, 现状差距: ${s.gap}`).join('\n')}
      
      **3.2 竞品分析**
      - 首先，**必须原样保留**以下竞品分析表格（Markdown格式）：
      ${competitorTableMd || '(暂无表格数据)'}
      - 然后，根据表格内容进行扩写分析。详细说明我们在哪些领域不如竞品，导致了哪些业务价值丢失，或者逻辑/流程的不完整。

      **章节四：ROADMAP落地计划**
      **4.1 今年目标**
      - 基于规划内容，生成今年的核心建设目标。
      **4.2 落地拆解 (Q1-Q4)**
      - 基于以下 Roadmap 数据，将目标拆解为 Q1-Q4 的具体内容。
      - 如果有多个目标，请分多行详细说明。
      ${data.roadmap.map(r => `- ${r.quarter}: [${r.moduleName}] ${r.milestone} (关键指标: ${r.metrics}) ${r.isKeyFocus ? '*年度重点*' : ''}`).join('\n')}

      **格式要求**:
      - 使用 #, ##, ### 标题结构。
      - 语气专业、商务、逻辑严密。
      - 确保图片占位符 {{ARCH_IMAGE_N}} 独占一行。
    `;

  let content = "";
  try {
    if (currentConfig.provider === AIProvider.QWEN) {
      content = await callQwen([{ role: "user", content: prompt }]);
    } else {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });
      content = response.text || "正在生成预览...";
    }
  } catch (error) {
    return "生成预览时出错，请检查 API 配置。\n\n" + error;
  }

  // Post-processing: Inject Images
  let finalContent = content;
  
  data.architecture.forEach((arch, index) => {
      // Use Base64 image if available
      const imgMd = arch.base64Data ? `\n\n![架构图-${index}](${arch.base64Data})\n\n` : `\n> [架构图-${index} 未上传或丢失]\n`;
      const placeholder = `{{ARCH_IMAGE_${index}}}`;
      
      if (finalContent.includes(placeholder)) {
          finalContent = finalContent.replace(placeholder, imgMd);
      } else {
          // Fallback mechanism: If AI didn't put the placeholder, try to put it in Section 2
          const section2Header = '产品架构规划蓝图';
          // Find the header position
          const headerIdx = finalContent.indexOf(section2Header);
          if (headerIdx !== -1) {
              // Try to find the subsection for this specific scope if possible, otherwise just append after header
              // Simple fallback: Append to the end of Section 2 (before Section 3)
              const section3Header = '产品规划分析';
              const endIdx = finalContent.indexOf(section3Header);
              
              if (endIdx !== -1) {
                  // Insert before Section 3
                  finalContent = finalContent.slice(0, endIdx) + `\n**[补充架构图-${index}]**\n` + imgMd + finalContent.slice(endIdx);
              } else {
                  // Just append if structure is weird
                   finalContent += imgMd;
              }
          } else {
              finalContent += imgMd;
          }
      }
  });

  return finalContent;
};