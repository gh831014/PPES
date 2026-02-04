import React, { useState } from 'react';
import { PlanningData, BusinessScenario, CompetitorRow } from '../types';
import { refineBusinessValue } from '../services/geminiService';

interface Props {
  data: PlanningData;
  updateData: (d: Partial<PlanningData>) => void;
}

const Step2Value: React.FC<Props> = ({ data, updateData }) => {
  const [ragLoading, setRagLoading] = useState(false);
  const [uploadedContext, setUploadedContext] = useState<string>('');

  // Scenario Handlers
  const addScenario = () => {
    const newScenario: BusinessScenario = {
      id: Date.now().toString(),
      processNode: '',
      role: '',
      capability: '',
      value: '',
      gap: ''
    };
    updateData({ scenarios: [...data.scenarios, newScenario] });
  };

  const updateScenario = (id: string, field: keyof BusinessScenario, val: string) => {
    const updated = data.scenarios.map(s => s.id === id ? { ...s, [field]: val } : s);
    updateData({ scenarios: updated });
  };

  const deleteScenario = (id: string) => {
    updateData({ scenarios: data.scenarios.filter(s => s.id !== id) });
  };

  // Competitor Table Handlers
  const handleHeaderChange = (index: number, val: string) => {
    const newHeaders = [...data.competitorHeaders];
    newHeaders[index] = val;
    updateData({ competitorHeaders: newHeaders });
  };

  const addCompetitorRow = () => {
    const newRow: CompetitorRow = {
      id: Date.now().toString(),
      data: Array(data.competitorHeaders.length).fill('')
    };
    updateData({ competitorRows: [...data.competitorRows, newRow] });
  };

  const updateCompetitorCell = (rowId: string, colIndex: number, val: string) => {
    const updatedRows = data.competitorRows.map(row => {
      if (row.id === rowId) {
        const newData = [...row.data];
        newData[colIndex] = val;
        return { ...row, data: newData };
      }
      return row;
    });
    updateData({ competitorRows: updatedRows });
  };

  const deleteCompetitorRow = (rowId: string) => {
    updateData({ competitorRows: data.competitorRows.filter(r => r.id !== rowId) });
  };

  // RAG Logic
  const handleRagFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (ev) => {
      setUploadedContext(ev.target?.result as string);
    };
    reader.readAsText(file);
  };

  const handleAiRefine = async (id: string) => {
    const scenario = data.scenarios.find(s => s.id === id);
    if (!scenario || !data.industry) return;

    setRagLoading(true);
    const newValue = await refineBusinessValue(scenario.value, uploadedContext, data.industry);
    updateScenario(id, 'value', newValue);
    setRagLoading(false);
  };

  return (
    <div className="space-y-8">
      {/* Business Scenarios Section */}
      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
        <div className="flex justify-between items-center mb-4">
           <h3 className="text-lg font-semibold text-slate-800">业务场景梳理</h3>
           <div className="flex items-center space-x-2">
             <label className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-1 rounded cursor-pointer transition">
               <input type="file" className="hidden" accept=".txt,.md,.json" onChange={handleRagFile} />
               <i className="fas fa-file-alt mr-1"></i> 加载上下文 (TXT)
             </label>
           </div>
        </div>

        {data.scenarios.map((s) => (
          <div key={s.id} className="bg-slate-50 p-4 rounded border border-slate-200 mb-4 relative group">
             <button onClick={() => deleteScenario(s.id)} className="absolute top-2 right-2 text-slate-400 hover:text-red-500"><i className="fas fa-times"></i></button>
             <div className="grid grid-cols-2 gap-4 mb-2">
                <input 
                  placeholder="流程节点 (如: 订单录入)" 
                  className="bg-white border border-slate-300 rounded p-2 text-sm"
                  value={s.processNode}
                  onChange={e => updateScenario(s.id, 'processNode', e.target.value)}
                />
                <input 
                  placeholder="业务角色 (如: 销售经理)" 
                  className="bg-white border border-slate-300 rounded p-2 text-sm"
                  value={s.role}
                  onChange={e => updateScenario(s.id, 'role', e.target.value)}
                />
             </div>
             <div className="mb-2">
                <textarea 
                  placeholder="期望能力描述..." 
                  className="w-full bg-white border border-slate-300 rounded p-2 text-sm h-16"
                  value={s.capability}
                  onChange={e => updateScenario(s.id, 'capability', e.target.value)}
                />
             </div>
             <div className="flex space-x-2 items-start">
               <div className="flex-grow">
                 <textarea 
                    placeholder="业务价值与 ROI..." 
                    className="w-full bg-white border border-slate-300 rounded p-2 text-sm h-20"
                    value={s.value}
                    onChange={e => updateScenario(s.id, 'value', e.target.value)}
                  />
               </div>
               <button 
                  onClick={() => handleAiRefine(s.id)}
                  disabled={ragLoading || !uploadedContext}
                  className={`p-2 rounded text-white text-xs whitespace-nowrap ${!uploadedContext ? 'bg-slate-300' : 'bg-purple-600 hover:bg-purple-700'}`}
                  title={!uploadedContext ? "请先上传上下文文件" : "AI 润色优化"}
               >
                 {ragLoading ? <i className="fas fa-spinner fa-spin"></i> : <><i className="fas fa-magic"></i> AI 润色</>}
               </button>
             </div>
          </div>
        ))}

        <button onClick={addScenario} className="w-full py-2 border-2 border-dashed border-brand-300 text-brand-600 rounded hover:bg-brand-50 font-medium text-sm">
          + 新增场景
        </button>
      </div>

      {/* Competitor Analysis Table */}
      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 overflow-x-auto">
        <h3 className="text-lg font-semibold text-slate-800 mb-4">竞品差距分析表</h3>
        <p className="text-sm text-slate-500 mb-4">编辑表头和内容，分析自身产品与竞品的优劣势。</p>
        
        <table className="w-full text-left text-sm border-collapse min-w-[1000px]">
          <thead>
            <tr>
              {data.competitorHeaders.map((header, idx) => (
                <th key={idx} className="border border-slate-300 bg-slate-100 p-2 font-semibold">
                   <input 
                      value={header}
                      onChange={(e) => handleHeaderChange(idx, e.target.value)}
                      className="bg-transparent w-full outline-none font-bold text-slate-700"
                   />
                </th>
              ))}
              <th className="border border-slate-300 bg-slate-100 w-10 text-center"></th>
            </tr>
          </thead>
          <tbody>
            {data.competitorRows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50">
                {data.competitorHeaders.map((_, colIdx) => (
                  <td key={colIdx} className="border border-slate-300 p-0">
                    <textarea 
                      value={row.data[colIdx] || ''}
                      onChange={(e) => updateCompetitorCell(row.id, colIdx, e.target.value)}
                      className="w-full h-full p-2 outline-none border-none bg-transparent resize-none min-h-[60px]"
                    />
                  </td>
                ))}
                <td className="border border-slate-300 text-center">
                  <button onClick={() => deleteCompetitorRow(row.id)} className="text-slate-400 hover:text-red-500">
                    <i className="fas fa-trash"></i>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <button onClick={addCompetitorRow} className="mt-4 py-2 px-4 border border-slate-300 text-slate-600 rounded hover:bg-slate-50 text-sm font-medium">
          + 新增分析行
        </button>
      </div>
    </div>
  );
};

export default Step2Value;