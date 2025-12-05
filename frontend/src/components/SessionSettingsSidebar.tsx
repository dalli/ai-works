import React, { useState, useEffect } from 'react';
import { X, Settings2 } from 'lucide-react';

interface SessionSettingsSidebarProps {
    isOpen: boolean;
    onClose: () => void;
    settings: {
        system_instruction: string;
        temperature: number;
        max_tokens: number;
    };
    onSave: (settings: {
        system_instruction: string;
        temperature: number;
        max_tokens: number;
    }) => void;
}

export const SessionSettingsSidebar: React.FC<SessionSettingsSidebarProps> = ({
    isOpen,
    onClose,
    settings,
    onSave
}) => {
    const [localSettings, setLocalSettings] = useState(settings);

    useEffect(() => {
        setLocalSettings(settings);
    }, [settings]);

    const handleSave = () => {
        onSave(localSettings);
        onClose();
    };

    if (!isOpen) return null;

    return (
        <>
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-black bg-opacity-50 z-40"
                onClick={onClose}
            />

            {/* Sidebar */}
            <div className={`fixed right-0 top-0 h-full w-96 bg-white shadow-xl z-50 transform transition-transform duration-300 ${isOpen ? 'translate-x-0' : 'translate-x-full'
                }`}>
                {/* Header */}
                <div className="p-4 border-b border-gray-200 flex justify-between items-center">
                    <div className="flex items-center gap-2">
                        <Settings2 size={20} className="text-gray-700" />
                        <h2 className="text-lg font-semibold text-gray-800">Session Settings</h2>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-gray-500 hover:text-gray-700 p-1 rounded hover:bg-gray-100"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6 overflow-y-auto h-[calc(100vh-140px)]">
                    {/* System Instruction */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            System Instruction
                        </label>
                        <textarea
                            value={localSettings.system_instruction || ''}
                            onChange={(e) => setLocalSettings({ ...localSettings, system_instruction: e.target.value })}
                            className="w-full h-32 p-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            placeholder="Enter system instruction for this session..."
                        />
                        <p className="text-xs text-gray-500 mt-1">
                            Custom system message that sets the behavior and context for the AI
                        </p>
                    </div>

                    {/* Temperature */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Temperature: {localSettings.temperature?.toFixed(1) || '0.7'}
                        </label>
                        <input
                            type="range"
                            min="0"
                            max="2"
                            step="0.1"
                            value={localSettings.temperature || 0.7}
                            onChange={(e) => setLocalSettings({ ...localSettings, temperature: parseFloat(e.target.value) })}
                            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                        />
                        <div className="flex justify-between text-xs text-gray-500 mt-1">
                            <span>Precise (0.0)</span>
                            <span>Balanced (1.0)</span>
                            <span>Creative (2.0)</span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                            Lower values make output more focused and deterministic, higher values make it more creative
                        </p>
                    </div>

                    {/* Max Tokens */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Max Tokens
                        </label>
                        <input
                            type="number"
                            min="100"
                            max="32768"
                            step="512"
                            value={localSettings.max_tokens || 8192}
                            onChange={(e) => setLocalSettings({ ...localSettings, max_tokens: parseInt(e.target.value) })}
                            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        <p className="text-xs text-gray-500 mt-1">
                            Maximum number of tokens to generate (100-32768, default: 8192)
                        </p>
                    </div>
                </div>

                {/* Footer */}
                <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-200 bg-white flex gap-3">
                    <button
                        onClick={onClose}
                        className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSave}
                        className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                        Save
                    </button>
                </div>
            </div>
        </>
    );
};
