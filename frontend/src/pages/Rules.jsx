import React, { useState, useEffect } from 'react';
import { rulesAPI } from '../services/api';
import toast from 'react-hot-toast';

export default function Rules() {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [formData, setFormData] = useState({
    type: 'ip',
    identifier: '',
    algorithm: 'token_bucket',
    limit: 100,
    window: 60,
    capacity: 100,
    refillRate: 10,
    burst: 20,
    enabled: true
  });

  useEffect(() => {
    fetchRules();
  }, []);

  const fetchRules = async () => {
    try {
      const response = await rulesAPI.listRules();
      setRules(response.data.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching rules:', error);
      toast.error('Failed to fetch rules');
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      const ruleData = {
        type: formData.type,
        identifier: formData.identifier,
        rule: {
          algorithm: formData.algorithm,
          limit: parseInt(formData.limit),
          window: parseInt(formData.window),
          capacity: parseInt(formData.capacity),
          refillRate: parseFloat(formData.refillRate),
          burst: parseInt(formData.burst),
          enabled: formData.enabled
        }
      };

      await rulesAPI.createRule(ruleData);
      toast.success('Rule saved successfully');
      setShowModal(false);
      fetchRules();
      resetForm();
    } catch (error) {
      console.error('Error saving rule:', error);
      toast.error('Failed to save rule');
    }
  };

  const handleDelete = async (type, identifier) => {
    if (!confirm(`Delete rule for ${type}:${identifier}?`)) return;
    
    try {
      await rulesAPI.deleteRule(type, identifier);
      toast.success('Rule deleted successfully');
      fetchRules();
    } catch (error) {
      console.error('Error deleting rule:', error);
      toast.error('Failed to delete rule');
    }
  };

  const handleEdit = (rule) => {
    setEditingRule(rule);
    setFormData({
      type: rule.type,
      identifier: rule.identifier,
      algorithm: rule.algorithm || 'token_bucket',
      limit: rule.limit || 100,
      window: rule.window || 60,
      capacity: rule.capacity || 100,
      refillRate: rule.refillRate || 10,
      burst: rule.burst || 20,
      enabled: rule.enabled === 'true' || rule.enabled === true
    });
    setShowModal(true);
  };

  const resetForm = () => {
    setFormData({
      type: 'ip',
      identifier: '',
      algorithm: 'token_bucket',
      limit: 100,
      window: 60,
      capacity: 100,
      refillRate: 10,
      burst: 20,
      enabled: true
    });
    setEditingRule(null);
  };

  if (loading) {
    return <div className="p-6">Loading...</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Rate Limit Rules</h1>
        <button
          onClick={() => { resetForm(); setShowModal(true); }}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Add New Rule
        </button>
      </div>

      {/* Rules Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Identifier</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Algorithm</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Limit</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Window</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {rules.map((rule, index) => (
              <tr key={index}>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className="px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                    {rule.type}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap font-mono text-sm">{rule.identifier}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{rule.algorithm}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{rule.limit}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{rule.window}s</td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {(rule.enabled === 'true' || rule.enabled === true) ? (
                    <span className="px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">
                      Enabled
                    </span>
                  ) : (
                    <span className="px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-800">
                      Disabled
                    </span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm space-x-2">
                  <button
                    onClick={() => handleEdit(rule)}
                    className="text-blue-600 hover:text-blue-900"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(rule.type, rule.identifier)}
                    className="text-red-600 hover:text-red-900"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rules.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            No rules configured. Create your first rule to get started.
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            <h2 className="text-2xl font-bold mb-4">
              {editingRule ? 'Edit Rule' : 'Create New Rule'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Type</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="w-full px-3 py-2 border rounded"
                    disabled={editingRule}
                  >
                    <option value="ip">IP Address</option>
                    <option value="user">User ID</option>
                    <option value="apikey">API Key</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Identifier</label>
                  <input
                    type="text"
                    value={formData.identifier}
                    onChange={(e) => setFormData({ ...formData, identifier: e.target.value })}
                    className="w-full px-3 py-2 border rounded"
                    placeholder="e.g., 192.168.1.1, user123, default"
                    required
                    disabled={editingRule}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Algorithm</label>
                  <select
                    value={formData.algorithm}
                    onChange={(e) => setFormData({ ...formData, algorithm: e.target.value })}
                    className="w-full px-3 py-2 border rounded"
                  >
                    <option value="token_bucket">Token Bucket</option>
                    <option value="sliding_window">Sliding Window</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Limit</label>
                  <input
                    type="number"
                    value={formData.limit}
                    onChange={(e) => setFormData({ ...formData, limit: e.target.value })}
                    className="w-full px-3 py-2 border rounded"
                    required
                    min="1"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Window (seconds)</label>
                  <input
                    type="number"
                    value={formData.window}
                    onChange={(e) => setFormData({ ...formData, window: e.target.value })}
                    className="w-full px-3 py-2 border rounded"
                    required
                    min="1"
                  />
                </div>

                {formData.algorithm === 'token_bucket' && (
                  <>
                    <div>
                      <label className="block text-sm font-medium mb-1">Capacity</label>
                      <input
                        type="number"
                        value={formData.capacity}
                        onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                        className="w-full px-3 py-2 border rounded"
                        required
                        min="1"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-1">Refill Rate (tokens/sec)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={formData.refillRate}
                        onChange={(e) => setFormData({ ...formData, refillRate: e.target.value })}
                        className="w-full px-3 py-2 border rounded"
                        required
                        min="0.1"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-sm font-medium mb-1">Burst</label>
                  <input
                    type="number"
                    value={formData.burst}
                    onChange={(e) => setFormData({ ...formData, burst: e.target.value })}
                    className="w-full px-3 py-2 border rounded"
                    required
                    min="0"
                  />
                </div>

                <div className="flex items-center">
                  <label className="flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.enabled}
                      onChange={(e) => setFormData({ ...formData, enabled: e.target.checked })}
                      className="mr-2 rounded"
                    />
                    <span className="text-sm font-medium">Enabled</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); resetForm(); }}
                  className="px-4 py-2 border rounded hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  {editingRule ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
