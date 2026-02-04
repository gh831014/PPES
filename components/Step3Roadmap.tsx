import React, { useState } from 'react';
import { PlanningData, RoadmapItem } from '../types';
import { suggestRoadmapModules } from '../services/geminiService';

interface Props {
  data: PlanningData;
  updateData: (d: Partial<PlanningData>) => void;
}

const Step3Roadmap: React.FC<Props> = ({ data, updateData }) => {
  const [loading, setLoading] = useState(false);

  const generateSuggestions = async () => {
    if (data.architecture.length === 0) {
      alert("请先完成架构图步骤。");
      return;
    }
    setLoading(true);
    // Combine all architecture descriptions
    const context = data.architecture.map(a => `Scope: ${a.scope}\n${a.description}`).join('\n\n');
    
    const suggestions = await suggestRoadmapModules(context, data.scopes);
    
    const newItems: RoadmapItem[] = suggestions.map((s, i) => ({
      id: Date.now().toString() + i,
      moduleName: s.moduleName,
      milestone: s.milestone,
      isKeyFocus: i === 0, // Default first to focus
      quarter: `Q${(i % 4) + 1}`,
      metrics: '效率提升 +15%'
    }));

    updateData({ roadmap: newItems });
    setLoading(false);
  };

  const updateItem = (id: string, field: keyof RoadmapItem, val: any) => {
    const updated = data.roadmap.map(r => r.id === id ? { ...r, [field]: val } : r);
    updateData({ roadmap: updated });
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-lg font-semibold text-slate-800">演进路线规划</h3>
          <button 
            onClick={generateSuggestions}
            disabled={loading}
            className="bg-brand-600 text-white px-4 py-2 rounded text-sm hover:bg-brand-700 shadow-sm disabled:opacity-50"
          >
            {loading ? <i className="fas fa-spinner fa-spin mr-2"></i> : <i className="fas fa-robot mr-2"></i>}
            自动生成规划
          </button>
        </div>

        {data.roadmap.length === 0 ? (
           <div className="text-center py-10 text-slate-400">
             <i className="fas fa-map-signs text-4xl mb-3"></i>
             <p>暂无规划项。请点击“自动生成规划”按钮。</p>
           </div>
        ) : (
          <div className="space-y-3">
             <div className="grid grid-cols-12 gap-2 text-xs font-bold text-slate-500 px-2 uppercase tracking-wide">
                <div className="col-span-1">重点</div>
                <div className="col-span-1">时间</div>
                <div className="col-span-3">功能模块</div>
                <div className="col-span-4">里程碑目标</div>
                <div className="col-span-3">核心指标</div>
             </div>
             {data.roadmap.map(item => (
               <div key={item.id} className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-3 rounded border border-slate-200 hover:shadow-sm transition">
                  <div className="col-span-1 flex justify-center">
                    <input 
                      type="checkbox" 
                      checked={item.isKeyFocus} 
                      onChange={e => updateItem(item.id, 'isKeyFocus', e.target.checked)}
                      className="w-4 h-4 text-brand-600 rounded"
                    />
                  </div>
                  <div className="col-span-1">
                     <select 
                       value={item.quarter} 
                       onChange={e => updateItem(item.id, 'quarter', e.target.value)}
                       className="w-full bg-white border border-slate-300 rounded px-1 py-1 text-xs"
                     >
                       {['Q1','Q2','Q3','Q4'].map(q => <option key={q}>{q}</option>)}
                     </select>
                  </div>
                  <div className="col-span-3">
                    <input 
                      value={item.moduleName}
                      onChange={e => updateItem(item.id, 'moduleName', e.target.value)}
                      className="w-full bg-transparent border-b border-transparent focus:border-brand-500 outline-none text-sm font-medium"
                    />
                  </div>
                  <div className="col-span-4">
                    <input 
                      value={item.milestone}
                      onChange={e => updateItem(item.id, 'milestone', e.target.value)}
                      className="w-full bg-transparent border-b border-transparent focus:border-brand-500 outline-none text-sm text-slate-600"
                    />
                  </div>
                  <div className="col-span-3 relative">
                    <input 
                      value={item.metrics}
                      onChange={e => updateItem(item.id, 'metrics', e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs"
                    />
                  </div>
               </div>
             ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Step3Roadmap;