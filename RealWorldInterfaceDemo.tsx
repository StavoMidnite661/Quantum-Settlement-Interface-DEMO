import React, { useState, useEffect } from 'react';

// Define TypeScript interfaces
interface ContractEvent {
  id: string;
  contractAddress: string;
  eventName: string;
  args: any;
  blockNumber: number;
  transactionHash: string;
  timestamp: number;
}

interface MonitoredContract {
  id: string;
  address: string;
  rpcUrl: string;
  name: string;
  events: ContractEvent[];
  isListening: boolean;
  lastUpdated: number;
}

const RealWorldInterfaceDemo: React.FC = () => {
  const [monitoredContracts, setMonitoredContracts] = useState<MonitoredContract[]>(() => {
    const saved = localStorage.getItem('monitoredContracts');
    return saved ? JSON.parse(saved) : [];
  });
  const [newContract, setNewContract] = useState({
    address: '',
    rpcUrl: '',
    name: ''
  });
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);

  // Save to localStorage whenever monitoredContracts changes
  useEffect(() => {
    localStorage.setItem('monitoredContracts', JSON.stringify(monitoredContracts));
  }, [monitoredContracts]);

  // Simulate adding a contract
  const addContract = () => {
    if (!newContract.address || !newContract.rpcUrl) return;

    const contract: MonitoredContract = {
      id: Date.now().toString(),
      address: newContract.address,
      rpcUrl: newContract.rpcUrl,
      name: newContract.name || `Contract ${monitoredContracts.length + 1}`,
      events: [],
      isListening: true,
      lastUpdated: Date.now()
    };

    // Simulate initial events for demo
    const initialEvents: ContractEvent[] = [
      {
        id: '1',
        contractAddress: newContract.address,
        eventName: 'Transfer',
        args: { from: '0x123...', to: '0x456...', value: '100' },
        blockNumber: 12345678,
        transactionHash: '0xabc123...',
        timestamp: Date.now() - 10000
      },
      {
        id: '2',
        contractAddress: newContract.address,
        eventName: 'BurnForPurchase',
        args: { buyer: '0x789...', amount: '50', productId: '1' },
        blockNumber: 12345679,
        transactionHash: '0xdef456...',
        timestamp: Date.now() - 5000
      }
    ];

    setMonitoredContracts([...monitoredContracts, { ...contract, events: initialEvents }]);
    setNewContract({ address: '', rpcUrl: '', name: '' });
  };

  // Toggle listening state
  const toggleListening = (id: string) => {
    setMonitoredContracts(monitoredContracts.map(contract => 
      contract.id === id 
        ? { ...contract, isListening: !contract.isListening, lastUpdated: Date.now() } 
        : contract
    ));
  };

  // Remove contract
  const removeContract = (id: string) => {
    setMonitoredContracts(monitoredContracts.filter(contract => contract.id !== id));
  };

  // Simulate adding a new event to a contract
  const simulateNewEvent = (contractId: string) => {
    const newEvent: ContractEvent = {
      id: Date.now().toString(),
      contractAddress: monitoredContracts.find(c => c.id === contractId)?.address || '',
      eventName: Math.random() > 0.5 ? 'Transfer' : 'Approval',
      args: { 
        from: '0x' + Math.random().toString(16).substr(2, 6), 
        to: '0x' + Math.random().toString(16).substr(2, 6), 
        value: Math.floor(Math.random() * 100).toString() 
      },
      blockNumber: Math.floor(Math.random() * 10000000) + 10000000,
      transactionHash: '0x' + Math.random().toString(16).substr(2, 10),
      timestamp: Date.now()
    };

    setMonitoredContracts(monitoredContracts.map(contract => 
      contract.id === contractId 
        ? { 
            ...contract, 
            events: [newEvent, ...contract.events],
            lastUpdated: Date.now()
          } 
        : contract
    ));
  };

  // Format timestamp
  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 to-gray-800 text-white p-6">
      <div className="max-w-7xl mx-auto">
        <header className="mb-12 text-center">
          <h1 className="text-4xl font-bold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-500">
            Quantum Settlement Interface (QSI)
          </h1>
          <p className="text-xl text-gray-300 max-w-3xl mx-auto">
            Real-time Blockchain Monitoring Dashboard
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Panel - Contract Management */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-700">
              <h2 className="text-2xl font-bold mb-4 text-blue-400">Add New Contract</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Contract Address
                  </label>
                  <input
                    type="text"
                    value={newContract.address}
                    onChange={(e) => setNewContract({...newContract, address: e.target.value})}
                    placeholder="0x..."
                    className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    RPC URL
                  </label>
                  <input
                    type="text"
                    value={newContract.rpcUrl}
                    onChange={(e) => setNewContract({...newContract, rpcUrl: e.target.value})}
                    placeholder="https://..."
                    className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Contract Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={newContract.name}
                    onChange={(e) => setNewContract({...newContract, name: e.target.value})}
                    placeholder="MyToken"
                    className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"
                  />
                </div>
                <button
                  onClick={addContract}
                  className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 rounded-lg font-semibold transition-all duration-300 transform hover:scale-[1.02]"
                >
                  Add Contract to Monitor
                </button>
              </div>
            </div>

            <div className="bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-700">
              <h2 className="text-2xl font-bold mb-4 text-purple-400">Monitored Contracts</h2>
              <div className="space-y-3">
                {monitoredContracts.length === 0 ? (
                  <p className="text-gray-400 text-center py-4">No contracts being monitored</p>
                ) : (
                  monitoredContracts.map((contract) => (
                    <div 
                      key={contract.id} 
                      className={`p-4 rounded-lg border ${
                        contract.isListening 
                          ? 'border-green-500 bg-gray-750' 
                          : 'border-gray-600 bg-gray-700'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="font-bold truncate max-w-[180px]">{contract.name}</h3>
                          <p className="text-sm text-gray-400 truncate max-w-[180px]">
                            {contract.address}
                          </p>
                        </div>
                        <div className="flex space-x-2">
                          <button
                            onClick={() => toggleListening(contract.id)}
                            className={`px-3 py-1 rounded text-sm ${
                              contract.isListening
                                ? 'bg-red-500 hover:bg-red-600'
                                : 'bg-green-500 hover:bg-green-600'
                            }`}
                          >
                            {contract.isListening ? 'Stop' : 'Start'}
                          </button>
                          <button
                            onClick={() => removeContract(contract.id)}
                            className="px-3 py-1 bg-gray-600 hover:bg-gray-500 rounded text-sm"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center mt-2 text-sm">
                        <div className={`w-3 h-3 rounded-full mr-2 ${
                          contract.isListening ? 'bg-green-500 animate-pulse' : 'bg-gray-500'
                        }`}></div>
                        <span>
                          {contract.isListening ? 'Listening' : 'Paused'} • {contract.events.length} events
                        </span>
                      </div>
                      <button
                        onClick={() => simulateNewEvent(contract.id)}
                        className="mt-3 w-full py-1 bg-gray-700 hover:bg-gray-600 rounded text-sm"
                      >
                        Simulate New Event
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right Panel - Event Display */}
          <div className="lg:col-span-2">
            <div className="bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-700 h-full">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-green-400">Real-time Events</h2>
                <div className="flex items-center">
                  <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse mr-2"></div>
                  <span className="text-sm text-gray-300">Live</span>
                </div>
              </div>

              {monitoredContracts.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-96 text-gray-500">
                  <div className="text-5xl mb-4">🔍</div>
                  <p className="text-xl">No contracts to monitor</p>
                  <p className="mt-2">Add a contract to begin monitoring blockchain events</p>
                </div>
              ) : (
                <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                  {monitoredContracts.flatMap(contract => 
                    contract.events.map(event => (
                      <div 
                        key={event.id} 
                        className={`p-4 rounded-lg border ${
                          event.eventName === 'BurnForPurchase' 
                            ? 'border-yellow-500 bg-gray-750' 
                            : 'border-gray-600 bg-gray-700'
                        }`}
                      >
                        <div className="flex justify-between">
                          <div>
                            <h3 className="font-bold text-lg">
                              {event.eventName}
                              {event.eventName === 'BurnForPurchase' && (
                                <span className="ml-2 px-2 py-1 bg-yellow-500 text-black text-xs rounded-full">
                                  PAYMENT
                                </span>
                              )}
                            </h3>
                            <p className="text-sm text-gray-400">
                              {contract.name} • {formatTime(event.timestamp)}
                            </p>
                          </div>
                          <div className="flex space-x-2">
                            <a
                              href={`https://etherscan.io/tx/${event.transactionHash}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1 bg-blue-600 hover:bg-blue-700 rounded text-sm"
                            >
                              View on Etherscan
                            </a>
                            <button
                              onClick={() => setExpandedEvent(expandedEvent === event.id ? null : event.id)}
                              className="px-3 py-1 bg-gray-600 hover:bg-gray-500 rounded text-sm"
                            >
                              {expandedEvent === event.id ? 'Hide' : 'Details'}
                            </button>
                          </div>
                        </div>
                        
                        {expandedEvent === event.id && (
                          <div className="mt-4 p-4 bg-gray-750 rounded-lg border border-gray-600">
                            <div className="grid grid-cols-2 gap-4 mb-4">
                              <div>
                                <p className="text-sm text-gray-400">Contract</p>
                                <p className="truncate">{event.contractAddress}</p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-400">Transaction Hash</p>
                                <p className="truncate">{event.transactionHash}</p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-400">Block Number</p>
                                <p>{event.blockNumber}</p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-400">Timestamp</p>
                                <p>{new Date(event.timestamp).toLocaleString()}</p>
                              </div>
                            </div>
                            
                            <div>
                              <p className="text-sm text-gray-400 mb-2">Event Arguments:</p>
                              <pre className="bg-gray-800 p-4 rounded text-sm overflow-x-auto">
                                {JSON.stringify(event.args, null, 2)}
                              </pre>
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  ).sort((a, b) => b.timestamp - a.timestamp)} {/* Sort by timestamp, newest first */}
                </div>
              )}
            </div>
          </div>
        </div>

        <footer className="mt-12 text-center text-gray-500 text-sm">
          <p>Quantum Settlement Interface v1.0 • Real-time Blockchain Monitoring</p>
        </footer>
      </div>
    </div>
  );
};

export default RealWorldInterfaceDemo;