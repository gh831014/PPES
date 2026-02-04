import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { INITIAL_DATA, PlanningData, AIProvider, DEFAULT_SUPABASE_URL, DEFAULT_SUPABASE_KEY, DEFAULT_QWEN_ENDPOINT, DEFAULT_QWEN_KEY, DEFAULT_QWEN_MODEL, HistoryRecord } from './types';
import { STEPS } from './constants';
import { saveLocal, loadLocal, initSupabase, checkSupabaseConnection, generateSQLSchema, getHistory } from './services/storageService';
import { generateFullDocumentPreview, setAIConfig, checkAIConnection } from './services/geminiService';
import { generateDocx } from './services/docxService';
import Step1Basic from './components/Step1Basic';
import Step2Value from './components/Step2Value';
import Step3Roadmap from './components/Step3Roadmap';

const App: React.FC = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const [data, setData] = useState<PlanningData>(INITIAL_DATA);
  const [previewContent, setPreviewContent] = useState<string>('**预览内容将在此处生成...**');
  const [isGenerating, setIsGenerating] = useState(false);
  
  // Status States
  const [dbStatus, setDbStatus] = useState<'connected' | 'error' | 'connecting'>('connecting');
  const [aiStatus, setAiStatus] = useState<'connected' | 'error' | 'checking'>('checking');
  
  // Settings & Config
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'db' | 'ai'>('ai');
  
  // History Modal
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRecords, setHistoryRecords] = useState<HistoryRecord[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const [dbConfig, setDbConfig] = useState({ 
    url: DEFAULT_SUPABASE_URL, 
    key: DEFAULT_SUPABASE_KEY 
  });
  
  const [aiConfig, setAiConfig] = useState({
    provider: AIProvider.GEMINI,
    apiKey: process.env.API_KEY || '',
    endpoint: DEFAULT_QWEN_ENDPOINT,
    modelName: DEFAULT_QWEN_MODEL
  });

  // Debounce ref for preview generation
  const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // Initialize Systems
  useEffect(() => {
    const initialize = async () => {
        // 1. Load Local Data
        const saved = loadLocal();
        if (saved) setData(saved);
        if (saved?.cachedReport) setPreviewContent(saved.cachedReport);

        // 2. Init DB
        initSupabase(dbConfig.url, dbConfig.key);
        const isDbOk = await checkSupabaseConnection();
        setDbStatus(isDbOk ? 'connected' : 'error');

        // 3. Init AI
        setAIConfig(aiConfig);
        const isAiOk = await checkAIConnection();
        setAiStatus(isAiOk ? 'connected' : 'error');
    };
    initialize();
  }, []);

  // Watch AI Config Changes to update Service
  useEffect(() => {
    setAIConfig(aiConfig);
  }, [aiConfig]);

  // Auto-save and Preview Debounce
  useEffect(() => {
    // Save current preview to data for history export capability
    const dataWithCache = { ...data, cachedReport: previewContent };
    saveLocal(dataWithCache);

    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    if (data.projectName) {
      timeoutRef.current = setTimeout(async () => {
        if (data.scopes.length > 0) {
          const md = await generateFullDocumentPreview(data);
          setPreviewContent(md);
        }
      }, 2000); // 2s debounce
    }
  }, [data]);

  const handleUpdateData = (patch: Partial<PlanningData>) => {
    setData(prev => ({ ...prev, ...patch, lastUpdated: Date.now() }));
  };

  const handleConnectDb = async () => {
    setDbStatus('connecting');
    initSupabase(dbConfig.url, dbConfig.key);
    const success = await checkSupabaseConnection();
    setDbStatus(success ? 'connected' : 'error');
  };

  const handleCopySQL = () => {
    navigator.clipboard.writeText(generateSQLSchema());
    alert("SQL 已复制到剪贴板！请在 Supabase SQL Editor 中运行以创建表结构。");
  };

  const handleCheckAI = async () => {
    setAiStatus('checking');
    const success = await checkAIConnection();
    setAiStatus(success ? 'connected' : 'error');
  };

  const handleExport = async () => {
    setIsGenerating(true);
    try {
      const blob = await generateDocx(data, previewContent);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${data.projectName.replace(/\s+/g, '_')}_规划书.docx`;
      a.click();
    } catch (e) {
      alert("导出失败");
    } finally {
      setIsGenerating(false);
    }
  };

  const openHistory = async () => {
    setHistoryOpen(true);
    setIsLoadingHistory(true);
    const recs = await getHistory();
    setHistoryRecords(recs);
    setIsLoadingHistory(false);
  };

  const restoreHistory = (record: HistoryRecord) => {
    if (confirm(`确定要恢复历史版本 "${record.project_name}" 吗？当前未保存的工作可能会丢失。`)) {
      setData(record.data);
      if (record.data.cachedReport) {
        setPreviewContent(record.data.cachedReport);
      }
      setHistoryOpen(false);
    }
  };

  const exportHistoryDocx = async (record: HistoryRecord) => {
    if (!record.data.cachedReport) {
      alert("该历史记录没有缓存的文档内容，请先恢复并重新生成。");
      return;
    }
    try {
      const blob = await generateDocx(record.data, record.data.cachedReport);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${record.project_name.replace(/\s+/g, '_')}_${new Date(record.updated_at).toLocaleDateString()}_规划书.docx`;
      a.click();
    } catch (e) {
      alert("导出失败");
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1: return <Step1Basic data={data} updateData={handleUpdateData} />;
      case 2: return <Step2Value data={data} updateData={handleUpdateData} />;
      case 3: return <Step3Roadmap data={data} updateData={handleUpdateData} />;
      default: return null;
    }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50">
      {/* Navbar */}
      <nav className="bg-white border-b border-slate-200 h-16 px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center space-x-3">
          <div className="bg-brand-600 text-white w-8 h-8 rounded flex items-center justify-center font-bold">P</div>
          <span className="font-semibold text-slate-800">产品规划专家系统 <span className="text-xs text-slate-400 font-normal">v1.1</span></span>
        </div>
        
        <div className="flex items-center space-x-4">
           {/* History Button */}
           <button 
             onClick={openHistory}
             className="text-slate-500 hover:text-brand-600 transition text-sm flex items-center space-x-1"
             title="历史记录"
           >
             <i className="fas fa-history"></i>
             <span className="hidden md:inline">历史记录</span>
           </button>

          {/* AI Status */}
          <div 
             className={`flex items-center space-x-2 text-xs px-2 py-1 rounded cursor-pointer ${aiStatus === 'error' ? 'bg-red-50 text-red-600' : 'bg-slate-50'}`}
             onClick={handleCheckAI}
             title="点击重试 AI 连接"
          >
             <span className={`w-2 h-2 rounded-full ${aiStatus === 'connected' ? 'bg-green-500' : (aiStatus === 'checking' ? 'bg-yellow-500 animate-pulse' : 'bg-red-500')}`}></span>
             <span className="hidden md:inline">{aiConfig.provider === AIProvider.GEMINI ? 'Gemini' : 'Qwen'}</span>
             {aiStatus === 'error' && <i className="fas fa-redo ml-1"></i>}
          </div>

          {/* DB Status */}
          <div 
            className={`flex items-center space-x-2 text-xs px-2 py-1 rounded cursor-pointer ${dbStatus === 'error' ? 'bg-red-50 text-red-600' : 'bg-slate-50'}`}
            onClick={handleConnectDb}
            title="点击重连数据库"
          >
            <span className={`w-2 h-2 rounded-full ${dbStatus === 'connected' ? 'bg-green-500' : (dbStatus === 'connecting' ? 'bg-yellow-500 animate-pulse' : 'bg-red-500')}`}></span>
            <span className="hidden md:inline">{dbStatus === 'connected' ? '云端同步' : '未连接'}</span>
            {dbStatus === 'error' && <i className="fas fa-redo ml-1"></i>}
          </div>

          <button 
            onClick={() => setSettingsOpen(true)}
            className="text-slate-500 hover:text-slate-800 transition p-2 rounded hover:bg-slate-100"
          >
            <i className="fas fa-cog"></i>
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Workspace */}
        <div className="w-1/2 flex flex-col border-r border-slate-200 bg-slate-50">
          <div className="flex items-center justify-between px-8 py-6 bg-white border-b border-slate-100">
             {STEPS.map((step, idx) => (
               <div key={step.id} className={`flex items-center ${idx < STEPS.length -1 ? 'flex-1' : ''}`}>
                 <div 
                    className={`flex items-center space-x-2 cursor-pointer ${currentStep === step.id ? 'opacity-100' : 'opacity-50'}`}
                    onClick={() => setCurrentStep(step.id)}
                 >
                   <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-colors ${currentStep === step.id ? 'border-brand-600 text-brand-600 bg-brand-50' : 'border-slate-300 text-slate-400'}`}>
                     {step.id}
                   </div>
                   <span className="font-medium text-sm text-slate-700 hidden lg:block">{step.title}</span>
                 </div>
                 {idx < STEPS.length - 1 && <div className="h-px bg-slate-200 flex-1 mx-4"></div>}
               </div>
             ))}
          </div>

          <div className="flex-1 overflow-y-auto p-8">
            {renderStep()}
          </div>

          <div className="p-6 bg-white border-t border-slate-200 flex justify-between items-center">
             <button 
               onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
               disabled={currentStep === 1}
               className="text-slate-500 hover:text-slate-800 disabled:opacity-30 px-4 py-2"
             >
               上一步
             </button>
             
             {currentStep < 3 ? (
               <button 
                  onClick={() => setCurrentStep(currentStep + 1)}
                  className="bg-brand-600 hover:bg-brand-700 text-white px-6 py-2 rounded shadow-sm transition"
               >
                 下一步
               </button>
             ) : (
               <button 
                  onClick={handleExport}
                  disabled={isGenerating}
                  className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded shadow-sm transition flex items-center"
               >
                 {isGenerating ? <i className="fas fa-spinner fa-spin mr-2"></i> : <i className="fas fa-file-word mr-2"></i>}
                 生成 .docx 文档
               </button>
             )}
          </div>
        </div>

        {/* Right Preview */}
        <div className="w-1/2 bg-white flex flex-col">
          <div className="h-10 bg-slate-100 border-b border-slate-200 flex items-center px-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">
            实时预览
          </div>
          <div className="flex-1 overflow-y-auto p-8 prose prose-slate max-w-none">
            {/* ReactMarkdown handles standard Markdown images automatically */}
            <ReactMarkdown>{previewContent}</ReactMarkdown>
          </div>
        </div>
      </div>

      {/* History Modal */}
      {historyOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-fade-in">
           <div className="bg-white rounded-lg w-[800px] shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
              <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
                  <h3 className="text-lg font-bold text-slate-800">历史规划记录</h3>
                  <button onClick={() => setHistoryOpen(false)} className="text-slate-400 hover:text-slate-600"><i className="fas fa-times"></i></button>
              </div>
              <div className="p-6 overflow-y-auto bg-slate-50">
                  {isLoadingHistory ? (
                      <div className="text-center py-10 text-slate-500"><i className="fas fa-spinner fa-spin mr-2"></i> 加载中...</div>
                  ) : historyRecords.length === 0 ? (
                      <div className="text-center py-10 text-slate-400">暂无历史记录</div>
                  ) : (
                      <div className="space-y-3">
                          {historyRecords.map(rec => (
                              <div key={rec.id} className="bg-white p-4 rounded border border-slate-200 flex justify-between items-center hover:shadow-md transition">
                                  <div>
                                      <div className="font-bold text-slate-800">{rec.project_name || "未命名项目"}</div>
                                      <div className="text-xs text-slate-500">更新时间: {new Date(rec.updated_at).toLocaleString()}</div>
                                      <div className="text-xs text-slate-400 mt-1">系统范围: {rec.data.scopes.join(', ') || '无'}</div>
                                  </div>
                                  <div className="flex space-x-2">
                                      <button 
                                        onClick={() => exportHistoryDocx(rec)}
                                        className="text-xs border border-green-600 text-green-600 px-3 py-1 rounded hover:bg-green-50"
                                      >
                                          <i className="fas fa-file-word mr-1"></i> 导出 DOCX
                                      </button>
                                      <button 
                                        onClick={() => restoreHistory(rec)}
                                        className="text-xs bg-brand-600 text-white px-3 py-1 rounded hover:bg-brand-700"
                                      >
                                          <i className="fas fa-upload mr-1"></i> 恢复到工作区
                                      </button>
                                  </div>
                              </div>
                          ))}
                      </div>
                  )}
              </div>
           </div>
        </div>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-fade-in">
          <div className="bg-white rounded-lg w-[500px] shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
            <div className="flex border-b border-slate-100">
                <button 
                  className={`flex-1 py-3 text-sm font-medium ${settingsTab === 'ai' ? 'text-brand-600 border-b-2 border-brand-600' : 'text-slate-500 hover:bg-slate-50'}`}
                  onClick={() => setSettingsTab('ai')}
                >
                    大模型配置
                </button>
                <button 
                  className={`flex-1 py-3 text-sm font-medium ${settingsTab === 'db' ? 'text-brand-600 border-b-2 border-brand-600' : 'text-slate-500 hover:bg-slate-50'}`}
                  onClick={() => setSettingsTab('db')}
                >
                    数据库配置
                </button>
            </div>
            
            <div className="p-6 overflow-y-auto">
                {settingsTab === 'ai' ? (
                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">模型厂商</label>
                            <select 
                                className="w-full border p-2 rounded text-sm"
                                value={aiConfig.provider}
                                onChange={(e) => {
                                    const prov = e.target.value as AIProvider;
                                    setAiConfig(prev => ({
                                        ...prev, 
                                        provider: prov,
                                        apiKey: prov === AIProvider.QWEN ? DEFAULT_QWEN_KEY : (process.env.API_KEY || '')
                                    }));
                                }}
                            >
                                <option value={AIProvider.GEMINI}>Google Gemini</option>
                                <option value={AIProvider.QWEN}>通义千问 (Qwen)</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">API Key</label>
                            <input 
                                type="password"
                                className="w-full border p-2 rounded text-sm font-mono"
                                value={aiConfig.apiKey}
                                onChange={e => setAiConfig({...aiConfig, apiKey: e.target.value})}
                            />
                        </div>
                        {aiConfig.provider === AIProvider.QWEN && (
                            <>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Endpoint</label>
                                    <input 
                                        className="w-full border p-2 rounded text-sm bg-slate-50"
                                        value={aiConfig.endpoint}
                                        onChange={e => setAiConfig({...aiConfig, endpoint: e.target.value})}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Model Name</label>
                                    <input 
                                        className="w-full border p-2 rounded text-sm"
                                        value={aiConfig.modelName}
                                        onChange={e => setAiConfig({...aiConfig, modelName: e.target.value})}
                                    />
                                </div>
                            </>
                        )}
                        <div className="pt-2">
                             <button 
                                onClick={handleCheckAI}
                                className={`w-full py-2 rounded text-sm text-white ${aiStatus === 'connected' ? 'bg-green-600' : 'bg-slate-600 hover:bg-slate-700'}`}
                             >
                                 {aiStatus === 'checking' ? '连接检测中...' : (aiStatus === 'connected' ? '连接成功 (点击重测)' : '测试连接')}
                             </button>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-4">
                         <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Supabase URL</label>
                            <input 
                                value={dbConfig.url} 
                                onChange={e => setDbConfig({...dbConfig, url: e.target.value})}
                                className="w-full border p-2 rounded text-sm" 
                            />
                         </div>
                         <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Anon Key</label>
                            <input 
                                type="password"
                                value={dbConfig.key} 
                                onChange={e => setDbConfig({...dbConfig, key: e.target.value})}
                                className="w-full border p-2 rounded text-sm font-mono" 
                            />
                         </div>
                         <div className="flex space-x-2 pt-2">
                             <button 
                                onClick={handleConnectDb}
                                className="flex-1 bg-brand-600 hover:bg-brand-700 text-white py-2 rounded text-sm"
                             >
                                 {dbStatus === 'connecting' ? '连接中...' : '保存并连接'}
                             </button>
                             <button 
                                onClick={handleCopySQL}
                                className="flex-1 border border-slate-300 hover:bg-slate-50 text-slate-700 py-2 rounded text-sm"
                             >
                                 <i className="fas fa-copy mr-1"></i> 复制 SQL 脚本
                             </button>
                         </div>
                         <p className="text-xs text-slate-400 mt-2">
                            注意：请确保已在 Supabase 数据库中执行了 SQL 脚本以创建必要的表结构。
                         </p>
                    </div>
                )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button onClick={() => setSettingsOpen(false)} className="text-slate-600 px-4 py-2 text-sm hover:text-slate-900">关闭</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;