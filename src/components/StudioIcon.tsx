import React from 'react';
import {
  FileText, Image as ImageIcon, Film, Headphones, Database, Code2, Palette,
  Type, Briefcase, Share2, Calculator, ShieldCheck, Layers
} from 'lucide-react';

export const StudioIcon: React.FC<{ name: string; className?: string }> = ({ name, className }) => {
  const cls = className || 'h-4 w-4';
  switch (name) {
    case 'FileText': return <FileText className={cls} />;
    case 'Image': return <ImageIcon className={cls} />;
    case 'Film': return <Film className={cls} />;
    case 'Headphones': return <Headphones className={cls} />;
    case 'Database': return <Database className={cls} />;
    case 'Code2': return <Code2 className={cls} />;
    case 'Palette': return <Palette className={cls} />;
    case 'Type': return <Type className={cls} />;
    case 'Briefcase': return <Briefcase className={cls} />;
    case 'Share2': return <Share2 className={cls} />;
    case 'Calculator': return <Calculator className={cls} />;
    case 'ShieldCheck': return <ShieldCheck className={cls} />;
    default: return <Layers className={cls} />;
  }
};
