import React, { useState } from 'react';
import { X, Trash2, Plus, RefreshCw } from 'lucide-react';
import { api, type LLMService } from '../api/client';

interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    services: LLMService[];
    onServicesChange: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, services, onServicesChange }) => {
    const [newService, setNewService] = useState({
        provider: 'openai',
        model_name: '',
        api_key: '',
        base_url: ''
    });
    const [availableModels, setAvailableModels] = useState<string[]>([]);
    const [fetchingModels, setFetchingModels] = useState(false);
    const [fetchError, setFetchError] = useState<string | null>(null);

    const handleFetchModels = async () => {
        if (!newService.provider) return;

        setFetchingModels(true);
        setFetchError(null);
        try {
            const models = await api.fetchModels(newService.provider, newService.api_key, newService.base_url || undefined);
            setAvailableModels(models);
            if (models.length > 0) {
                setNewService(prev => ({ ...prev, model_name: models[0] }));
            }
        } catch (error) {
            console.error("Failed to fetch models", error);
            setFetchError("Failed to fetch models. Check credentials.");
            setAvailableModels([]);
        } finally {
            setFetchingModels(false);
        }
    };

    const handleAddService = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await api.createService({
                name: newService.model_name,
                provider: newService.provider,
                model_name: newService.model_name,
                api_key: newService.api_key,
                base_url: newService.base_url || undefined
            });
            setNewService({ provider: 'openai', model_name: '', api_key: '', base_url: '' });
            setAvailableModels([]);
            onServicesChange();
        } catch (error) {
            console.error("Failed to add service", error);
        }
    };

    const handleDeleteService = async (id: number) => {
        try {
            await api.deleteService(id);
            onServicesChange();
        } catch (error) {
            console.error("Failed to delete service", error);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                    <h2 className="text-xl font-semibold text-gray-800">Settings</h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
                        <X size={24} />
                    </button>
                </div>

                <div className="p-6 space-y-8">
                    <section>
                        <h3 className="text-lg font-medium text-gray-900 mb-4">Add New Model</h3>
                        <form onSubmit={handleAddService} className="grid grid-cols-1 gap-4 md:grid-cols-2">

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Provider</label>
                                <select
                                    value={newService.provider}
                                    onChange={e => setNewService({ ...newService, provider: e.target.value, model_name: '', base_url: '' })}
                                    className="w-full p-2 border rounded"
                                >
                                    <option value="openai">OpenAI</option>
                                    <option value="anthropic">Anthropic</option>
                                    <option value="gemini">Gemini</option>
                                    <option value="ollama">Ollama</option>
                                    <option value="mock">Mock</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Base URL (Optional)</label>
                                <input
                                    type="text"
                                    placeholder={newService.provider === 'ollama' ? 'http://localhost:11434' : 'https://api...'}
                                    value={newService.base_url}
                                    onChange={e => setNewService({ ...newService, base_url: e.target.value })}
                                    className="w-full p-2 border rounded"
                                />
                            </div>

                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-gray-700 mb-1">API Key</label>
                                <input
                                    type="password"
                                    placeholder="sk-..."
                                    value={newService.api_key}
                                    onChange={e => setNewService({ ...newService, api_key: e.target.value })}
                                    className="w-full p-2 border rounded"
                                    required={newService.provider !== 'ollama' && newService.provider !== 'mock'}
                                />
                            </div>

                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-gray-700 mb-1">Model</label>
                                <div className="flex gap-2">
                                    {availableModels.length > 0 ? (
                                        <select
                                            value={newService.model_name}
                                            onChange={e => setNewService({ ...newService, model_name: e.target.value })}
                                            className="flex-1 p-2 border rounded"
                                            required
                                        >
                                            {availableModels.map(m => (
                                                <option key={m} value={m}>{m}</option>
                                            ))}
                                        </select>
                                    ) : (
                                        <input
                                            type="text"
                                            placeholder="e.g. gpt-4"
                                            value={newService.model_name}
                                            onChange={e => setNewService({ ...newService, model_name: e.target.value })}
                                            className="flex-1 p-2 border rounded"
                                            required
                                        />
                                    )}
                                    <button
                                        type="button"
                                        onClick={handleFetchModels}
                                        disabled={fetchingModels}
                                        className="bg-gray-100 text-gray-700 px-3 py-2 rounded hover:bg-gray-200 flex items-center gap-2"
                                        title="Fetch Models"
                                    >
                                        <RefreshCw size={18} className={fetchingModels ? 'animate-spin' : ''} />
                                    </button>
                                </div>
                                {fetchError && <p className="text-red-500 text-xs mt-1">{fetchError}</p>}
                            </div>

                            <button type="submit" className="md:col-span-2 bg-green-600 text-white py-2 rounded hover:bg-green-700 flex items-center justify-center gap-2 mt-2">
                                <Plus size={18} /> Add Service
                            </button>
                        </form>
                    </section>

                    <section>
                        <h3 className="text-lg font-medium text-gray-900 mb-4">Registered Models</h3>
                        <div className="space-y-2">
                            {services.map(service => (
                                <div key={service.id} className="flex items-center justify-between p-3 bg-gray-50 rounded border">
                                    <div>
                                        <p className="font-medium text-gray-800">{service.name}</p>
                                        <p className="text-sm text-gray-500">
                                            {service.provider} - {service.model_name}
                                            {service.base_url && <span className="ml-2 text-xs bg-gray-200 px-1 rounded">Custom URL</span>}
                                        </p>
                                    </div>
                                    <button onClick={() => handleDeleteService(service.id)} className="text-red-500 hover:text-red-700">
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            ))}
                            {services.length === 0 && <p className="text-gray-500 text-sm">No models registered.</p>}
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
};
