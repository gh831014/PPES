import React, { useState } from 'react';
import { PlanningData, Industry, SystemScope, ArchitectureNode } from '../types';
import { INDUSTRIES, SYSTEM_SCOPES } from '../constants';
import { analyzeArchitectureImage } from '../services/geminiService';

interface Props {
  data: PlanningData;
  updateData: (d: Partial<PlanningData>) => void;
}

const Step1Basic: React.FC<Props> = ({ data, updateData }) => {
  const [analyzing, setAnalyzing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  
  // Temporary state for the upload modal
  const [tempFile, setTempFile] = useState<File | null>(null);
  const [tempScopes, setTempScopes] = useState<SystemScope[]>([]);

  const handleScopeChange = (scope: SystemScope) => {
    const current = new Set(data.scopes);
    if (current.has(scope)) current.delete(scope);
    else current.add(scope);
    updateData({ scopes: Array.from(current) });
  };

  const startUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        alert("文件过大。最大支持 10MB。");
        return;
      }
      setTempFile(file);
      setTempScopes([]); // Reset selection
      setIsUploading(true);
    }
  };

  const toggleTempScope = (scope: SystemScope) => {
    setTempScopes(prev => prev.includes(scope) ? prev.filter(s => s !== scope) : [...prev, scope]);
  };

  const confirmUpload = async () => {
    if (!tempFile || tempScopes.length === 0) {
      alert("请选择图片并至少指定一个系统范围。");
      return;
    }

    setIsUploading(false); // Close modal
    setAnalyzing(true);
    
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        // Get Base64 string (without "data:image/png;base64," prefix for API usage if needed, but keeping full for storage)
        const fullBase64 = reader.result as string;
        const base64Content = fullBase64.split(',')[1];
        
        // Analyze with Gemini
        const description = await analyzeArchitectureImage(base64Content, tempScopes);

        const newNode: ArchitectureNode = {
          id: Date.now().toString(),
          scopes: tempScopes,
          description,
          imageUrl: URL.createObjectURL(tempFile), // For immediate preview (volatile)
          base64Data: fullBase64 // Persisted storage (includes data:mime/type;base64, prefix)
        };

        updateData({ architecture: [...data.architecture, newNode] });
        setTempFile(null);
        setTempScopes([]);
      };
      reader.readAsDataURL(tempFile);
    } catch (err) {
      console.error(err);
      alert("解析失败，请重试。");
    } finally {
      setAnalyzing(false);
    }
  };

  const removeNode = (id: string) => {
    updateData({ architecture: data.architecture.filter(a => a.id !== id) });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
        <h3 className="text-lg font-semibold text-slate-800 mb-4">项目基础信息</h3>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">项目名称</label>
            <input 
              type="text" 
              className="w-full border border-slate-300 rounded p-2 focus:ring-2 focus:ring-brand-500 outline-none"
              value={data.projectName}
              onChange={(e) => updateData({ projectName: e.target.value })}
              placeholder="例如：新一代供应链中台"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">所属行业</label>
            <select 
              className="w-full border border-slate-300 rounded p-2 focus:ring-2 focus:ring-brand-500 outline-none"
              value={data.industry}
              onChange={(e) => updateData({ industry: e.target.value as Industry })}
            >
              <option value="">请选择行业...</option>
              {INDUSTRIES.map(i => <option key={i} value={i}>{i}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">系统范围</label>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
              {SYSTEM_SCOPES.map(scope => (
                <label key={scope} className={`flex items-center space-x-2 p-2 rounded cursor-pointer border transition-colors ${data.scopes.includes(scope) ? 'bg-brand-50 border-brand-500' : 'bg-slate-50 border-transparent hover:bg-slate-100'}`}>
                  <input 
                    type="checkbox" 
                    checked={data.scopes.includes(scope)}
                    onChange={() => handleScopeChange(scope)}
                    className="rounded text-brand-600 focus:ring-brand-500"
                  />
                  <span className="text-xs lg:text-sm">{scope}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
        <div className="flex justify-between items-center mb-4">
           <h3 className="text-lg font-semibold text-slate-800">架构图解析</h3>
           {analyzing && <span className="text-sm text-brand-600 animate-pulse"><i className="fas fa-spinner fa-spin mr-2"></i>AI 正在分析架构图...</span>}
        </div>
        
        <p className="text-sm text-slate-500 mb-4">上传系统架构图，并指定该图包含的系统模块。系统将保存图片并在生成文档时展示。</p>

        {/* Existing Nodes */}
        <div className="space-y-6 mb-6">
          {data.architecture.map((node) => (
            <div key={node.id} className="border border-slate-200 rounded-lg p-4 bg-slate-50 relative">
               <button 
                 onClick={() => removeNode(node.id)}
                 className="absolute top-2 right-2 text-slate-400 hover:text-red-500"
               >
                 <i className="fas fa-trash"></i>
               </button>
               <div className="flex flex-wrap gap-2 mb-3">
                 {node.scopes.map(s => (
                   <span key={s} className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full font-medium">
                     {s}
                   </span>
                 ))}
               </div>
               <div className="flex gap-4 items-start">
                  {/* Prioritize base64Data if available (persisted), else imageUrl (session blob) */}
                  {(node.base64Data || node.imageUrl) && (
                    <img 
                        src={node.base64Data || node.imageUrl} 
                        alt="Architecture" 
                        className="w-32 h-24 object-cover rounded border border-slate-200 cursor-pointer hover:opacity-90" 
                        onClick={() => window.open(node.base64Data || node.imageUrl, '_blank')} 
                    />
                  )}
                  <div className="flex-1">
                     <div className="text-xs text-slate-700 whitespace-pre-wrap max-h-40 overflow-y-auto bg-white p-3 rounded border border-slate-200">
                       {node.description}
                     </div>
                  </div>
               </div>
            </div>
          ))}
        </div>

        {/* Upload Button */}
        <label className={`block w-full border-2 border-dashed border-slate-300 rounded-lg p-6 text-center hover:bg-slate-50 cursor-pointer transition ${analyzing ? 'opacity-50 pointer-events-none' : ''}`}>
          <input type="file" className="hidden" accept="image/*" onChange={startUpload} disabled={analyzing} />
          <span className="text-slate-500 font-medium">
             <i className="fas fa-plus-circle mr-2 text-brand-500"></i>
             添加架构图
          </span>
        </label>
      </div>

      {/* Scope Selection Modal */}
      {isUploading && tempFile && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-[500px] max-w-full shadow-xl">
             <h4 className="text-lg font-bold mb-4">选择架构图涵盖的系统</h4>
             <p className="text-sm text-slate-500 mb-4">请勾选该架构图涉及的业务系统范围（可多选）：</p>
             
             <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto mb-6">
               {data.scopes.length > 0 ? data.scopes.map(scope => (
                 <label key={scope} className={`flex items-center space-x-2 p-2 rounded cursor-pointer border ${tempScopes.includes(scope) ? 'bg-brand-50 border-brand-500' : 'border-slate-200 hover:bg-slate-50'}`}>
                    <input 
                      type="checkbox"
                      checked={tempScopes.includes(scope)}
                      onChange={() => toggleTempScope(scope)}
                      className="rounded text-brand-600"
                    />
                    <span className="text-xs font-medium">{scope}</span>
                 </label>
               )) : (
                 <p className="col-span-2 text-red-500 text-sm">请先在上方“项目基础信息”中选择系统范围。</p>
               )}
             </div>

             <div className="flex justify-end space-x-3">
               <button 
                 onClick={() => { setIsUploading(false); setTempFile(null); }}
                 className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded text-sm"
               >
                 取消
               </button>
               <button 
                 onClick={confirmUpload}
                 className="px-4 py-2 bg-brand-600 text-white rounded text-sm hover:bg-brand-700"
               >
                 开始分析
               </button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Step1Basic;