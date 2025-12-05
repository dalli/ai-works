import React, { useState, useEffect } from 'react';
import { BarChart3 } from 'lucide-react';
import { api } from '../api/client';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface ModelStats {
    service_id: number;
    service_name: string;
    model_name: string;
    total_input_tokens: number;
    total_output_tokens: number;
    total_tokens: number;
}

interface DateStats {
    date: string;
    service_name: string;
    model_name: string;
    input_tokens: number;
    output_tokens: number;
    total_tokens: number;
}

export const Statistics: React.FC = () => {
    const [modelStats, setModelStats] = useState<ModelStats[]>([]);
    const [dateStats, setDateStats] = useState<DateStats[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        loadStats();
    }, []);

    const loadStats = async () => {
        setLoading(true);
        try {
            const [byModel, byDate] = await Promise.all([
                api.getStatsByModel(),
                api.getStatsByDate()
            ]);
            setModelStats(byModel);
            setDateStats(byDate);
        } catch (error) {
            console.error("Failed to load statistics", error);
        } finally {
            setLoading(false);
        }
    };

    // Aggregate by date for line chart
    const dateAggregated = dateStats.reduce((acc, stat) => {
        const existing = acc.find(item => item.date === stat.date);
        if (existing) {
            existing.input_tokens += stat.input_tokens;
            existing.output_tokens += stat.output_tokens;
        } else {
            acc.push({
                date: stat.date,
                input_tokens: stat.input_tokens,
                output_tokens: stat.output_tokens
            });
        }
        return acc;
    }, [] as { date: string; input_tokens: number; output_tokens: number }[]);

    // Sort by date
    dateAggregated.sort((a, b) => a.date.localeCompare(b.date));

    return (
        <div className="flex-1 flex flex-col h-full bg-white overflow-y-auto">
            {/* Header */}
            <div className="p-6 border-b bg-white shadow-sm sticky top-0 z-10">
                <div className="flex items-center gap-2">
                    <BarChart3 size={24} className="text-blue-600" />
                    <h2 className="text-xl font-semibold text-gray-800">Statistics</h2>
                </div>
            </div>

            <div className="p-6 space-y-8">
                {loading ? (
                    <div className="text-center py-8 text-gray-500">Loading statistics...</div>
                ) : (
                    <>
                        {/* By Model Section */}
                        <section>
                            <h3 className="text-lg font-medium text-gray-900 mb-4">Token Usage by Model</h3>

                            {/* Table */}
                            <div className="overflow-x-auto mb-6">
                                <table className="min-w-full border border-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-4 py-2 text-left text-sm font-medium text-gray-700">Model</th>
                                            <th className="px-4 py-2 text-right text-sm font-medium text-gray-700">Input Tokens</th>
                                            <th className="px-4 py-2 text-right text-sm font-medium text-gray-700">Output Tokens</th>
                                            <th className="px-4 py-2 text-right text-sm font-medium text-gray-700">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {modelStats.map((stat) => (
                                            <tr key={stat.service_id} className="border-t">
                                                <td className="px-4 py-2 text-sm text-gray-800">{stat.service_name} ({stat.model_name})</td>
                                                <td className="px-4 py-2 text-sm text-right text-gray-600">{stat.total_input_tokens.toLocaleString()}</td>
                                                <td className="px-4 py-2 text-sm text-right text-gray-600">{stat.total_output_tokens.toLocaleString()}</td>
                                                <td className="px-4 py-2 text-sm text-right font-medium text-gray-800">{stat.total_tokens.toLocaleString()}</td>
                                            </tr>
                                        ))}
                                        {modelStats.length === 0 && (
                                            <tr>
                                                <td colSpan={4} className="px-4 py-4 text-center text-gray-500 text-sm">No data available</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Bar Chart */}
                            {modelStats.length > 0 && (
                                <ResponsiveContainer width="100%" height={300}>
                                    <BarChart data={modelStats}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="service_name" />
                                        <YAxis />
                                        <Tooltip />
                                        <Legend />
                                        <Bar dataKey="total_input_tokens" fill="#3b82f6" name="Input Tokens" />
                                        <Bar dataKey="total_output_tokens" fill="#10b981" name="Output Tokens" />
                                    </BarChart>
                                </ResponsiveContainer>
                            )}
                        </section>

                        {/* By Date Section */}
                        <section>
                            <h3 className="text-lg font-medium text-gray-900 mb-4">Token Usage by Date</h3>

                            {/* Table */}
                            <div className="overflow-x-auto mb-6">
                                <table className="min-w-full border border-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-4 py-2 text-left text-sm font-medium text-gray-700">Date</th>
                                            <th className="px-4 py-2 text-left text-sm font-medium text-gray-700">Model</th>
                                            <th className="px-4 py-2 text-right text-sm font-medium text-gray-700">Input Tokens</th>
                                            <th className="px-4 py-2 text-right text-sm font-medium text-gray-700">Output Tokens</th>
                                            <th className="px-4 py-2 text-right text-sm font-medium text-gray-700">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dateStats.map((stat, idx) => (
                                            <tr key={idx} className="border-t">
                                                <td className="px-4 py-2 text-sm text-gray-800">{stat.date}</td>
                                                <td className="px-4 py-2 text-sm text-gray-600">{stat.service_name}</td>
                                                <td className="px-4 py-2 text-sm text-right text-gray-600">{stat.input_tokens.toLocaleString()}</td>
                                                <td className="px-4 py-2 text-sm text-right text-gray-600">{stat.output_tokens.toLocaleString()}</td>
                                                <td className="px-4 py-2 text-sm text-right font-medium text-gray-800">{stat.total_tokens.toLocaleString()}</td>
                                            </tr>
                                        ))}
                                        {dateStats.length === 0 && (
                                            <tr>
                                                <td colSpan={5} className="px-4 py-4 text-center text-gray-500 text-sm">No data available</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Line Chart */}
                            {dateAggregated.length > 0 && (
                                <ResponsiveContainer width="100%" height={300}>
                                    <LineChart data={dateAggregated}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="date" />
                                        <YAxis />
                                        <Tooltip />
                                        <Legend />
                                        <Line type="monotone" dataKey="input_tokens" stroke="#3b82f6" name="Input Tokens" />
                                        <Line type="monotone" dataKey="output_tokens" stroke="#10b981" name="Output Tokens" />
                                    </LineChart>
                                </ResponsiveContainer>
                            )}
                        </section>
                    </>
                )}
            </div>
        </div>
    );
};
