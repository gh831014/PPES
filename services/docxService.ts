import { Document, Packer, Paragraph, TextRun, HeadingLevel, ImageRun, Table, TableRow, TableCell, WidthType, BorderStyle } from "docx";
import { PlanningData } from "../types";

export const generateDocx = async (data: PlanningData, aiGeneratedContent: string): Promise<Blob> => {
  const children: any[] = [];

  children.push(
    new Paragraph({
      text: data.projectName || "产品规划方案",
      heading: HeadingLevel.TITLE,
    })
  );

  children.push(
    new Paragraph({
      text: `生成时间: ${new Date().toLocaleDateString()}`,
      spacing: { after: 200 },
    })
  );

  const lines = aiGeneratedContent.split('\n');
  const imageRegex = /!\[.*?\]\((.*?)\)/;
  
  // Table state
  let inTable = false;
  let tableRows: string[][] = [];

  const processTable = () => {
      if (tableRows.length < 2) return; // Not a valid table

      // Filter out separator row (e.g., |---|---|)
      const contentRows = tableRows.filter(row => !row.every(cell => cell.match(/^-+$/)));

      const docxRows = contentRows.map((row) => {
          return new TableRow({
              children: row.map(cellText => new TableCell({
                  children: [new Paragraph({ text: cellText.trim() })],
                  width: { size: 100 / row.length, type: WidthType.PERCENTAGE },
                  margins: { top: 100, bottom: 100, left: 100, right: 100 },
                  borders: {
                      top: { style: BorderStyle.SINGLE, size: 1 },
                      bottom: { style: BorderStyle.SINGLE, size: 1 },
                      left: { style: BorderStyle.SINGLE, size: 1 },
                      right: { style: BorderStyle.SINGLE, size: 1 },
                  }
              }))
          });
      });

      children.push(new Table({
          rows: docxRows,
          width: { size: 100, type: WidthType.PERCENTAGE },
      }));
      
      // Add some spacing after table
      children.push(new Paragraph({ text: "", spacing: { after: 200 }}));
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // 1. Table Detection (Simple Markdown Table Parser)
    if (line.startsWith('|') && line.endsWith('|')) {
        inTable = true;
        // Split by pipe, remove empty first/last elements derived from leading/trailing pipes
        const cells = line.split('|').map(c => c.trim()).slice(1, -1);
        tableRows.push(cells);
        continue;
    } else {
        if (inTable) {
            processTable();
            inTable = false;
            tableRows = [];
        }
    }

    // 2. Image Detection
    const imgMatch = line.match(imageRegex);
    if (imgMatch) {
        const src = imgMatch[1];
        if (src.startsWith('data:image')) {
            try {
                const base64Data = src.split(',')[1];
                children.push(new Paragraph({
                    children: [
                        new ImageRun({
                            data: Uint8Array.from(atob(base64Data), c => c.charCodeAt(0)),
                            transformation: {
                                width: 500,
                                height: 300,
                            },
                        }),
                    ],
                    spacing: { before: 200, after: 200 }
                }));
                continue;
            } catch (e) {
                console.error("Error embedding image into DOCX", e);
            }
        }
    }

    // 3. Heading Detection
    if (line.startsWith('# ')) {
      children.push(new Paragraph({
        text: line.replace('# ', ''),
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 120 }
      }));
    } else if (line.startsWith('## ')) {
      children.push(new Paragraph({
        text: line.replace('## ', ''),
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 100 }
      }));
    } else if (line.startsWith('### ')) {
      children.push(new Paragraph({
        text: line.replace('### ', ''),
        heading: HeadingLevel.HEADING_3,
        spacing: { before: 160, after: 80 }
      }));
    } 
    // 4. List Items
    else if (line.startsWith('- ') || line.startsWith('* ')) {
      children.push(new Paragraph({
        children: [new TextRun(line.replace(/^[-*] /, ''))],
        bullet: { level: 0 }
      }));
    } 
    // 5. Standard Text
    else if (line.length > 0) {
      children.push(new Paragraph({
        children: [new TextRun(line)],
        spacing: { after: 120 }
      }));
    }
  }

  // Handle case where table is at the very end
  if (inTable) {
      processTable();
  }

  const doc = new Document({
    sections: [{
      properties: {},
      children: children,
    }],
  });

  return await Packer.toBlob(doc);
};