import React, { useState, useEffect, useCallback } from 'react';
import { Contract, EventLog, Interface, isAddress, JsonRpcProvider } from 'ethers';
import { useWallet } from '../contexts/WalletContext';
import { POS_CREDIT_TOKEN_ABI } from '../abi';
import { parsePaymentEvent } from '../utils/helpers';
import { Payment, MonitoredContract, NormalizedEvent } from '../types';
import { 
  WifiIcon, 
  RefreshIcon, 
  CheckCircleIcon, 
  AlertTriangleIcon, 
  ClockIcon, 
  ExternalLinkIcon,
  ChevronDownIcon,
  ChevronUpIcon
} from './Icons';
import { ConfirmationModal } from './ConfirmationModal';
import { useToast } from '../contexts/ToastContext';

interface ContractMonitor {
  id: string;
  name: string;
  address: string;
  rpcUrl: string;
  abi: any;
  isMonitoring: boolean;
  events: NormalizedEvent[];
}

interface AdvancedBlockchainInterfaceProps {
  onNewPayment: (payment: Payment) => void;
  onNewEvent?: (event: any) => void;
}

// JSON viewer component for displaying event data
const JsonViewer: React.FC<{ data: Record<string, any> }> = ({ data }) => {
  const jsonString = JSON.stringify(
    data,
    (key, value) => (typeof value === 'bigint' ? value.toString() : value),
    2
  );

  // Basic syntax highlighting with regex
  const highlightedJson = jsonString
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') // HTML escape
    .replace(/"(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?/g, (match) => { // Match strings and keys
      let cls = 'text-green-400'; // String color
      if (/:$/.test(match)) {
        cls = 'text-amber-400'; // Key color
      }
      return `<span class="${cls}">${match}</span>`;
    })
    .replace(/\b(true|false)\b/g, '<span class="text-purple-400">$1</span>') // Boolean
    .replace(/\b(null)\b/g, '<span class="text-slate-500">$1</span>') // Null
    .replace(/\b-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b(?!(<\/span>))/g, '<span class="text-sky-400">$&</span>'); // Number (ensuring it's not inside a span already);

  return (
    <pre
      className="mt-2 text-xs bg-slate-950 p-3 rounded-md text-slate-400 font-mono overflow-x-auto"
      dangerouslySetInnerHTML={{ __html: highlightedJson }}
    />
  );
};

// Event card component for displaying blockchain events
const EventCard: React.FC<{ event: NormalizedEvent }> = ({ event }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const etherscanLink = `https://etherscan.io/tx/${event.transactionHash}`;

  return (
    <div className="bg-slate-900/50 p-4 rounded-lg border border-slate-800">
      <div className="flex justify-between items-start">
        <div>
          <p className="text-sm text-slate-400">{event.contractName}</p>
          <p className="text-lg font-semibold text-cyan-400">{event.eventName}</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ClockIcon className="w-3 h-3" />
          <span>{new Date(event.timestamp).toLocaleString()}</span>
        </div>
      </div>
      <div className="mt-3 pt-3 border-t border-slate-800 space-y-2 text-sm">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-300">Tx Hash:</span>
          <a href={etherscanLink} target="_blank" rel="noopener noreferrer" className="font-mono text-cyan-400 hover:underline truncate flex items-center gap-1.5">
            <span>{`${event.transactionHash.substring(0, 10)}...${event.transactionHash.substring(event.transactionHash.length - 8)}`}</span>
            <ExternalLinkIcon className="w-3 h-3" />
          </a>
        </div>
        <button onClick={() => setIsExpanded(!isExpanded)} className="flex items-center gap-1 text-slate-400 hover:text-slate-200 text-xs font-semibold">
          {isExpanded ? <ChevronUpIcon className="w-3 h-3" /> : <ChevronDownIcon className="w-3 h-3" />}
          {isExpanded ? 'Hide Data' : 'Show Data'}
        </button>
        {isExpanded && <JsonViewer data={event.args} />}
      </div>
    </div>
  );
};

export const AdvancedBlockchainInterface: React.FC<AdvancedBlockchainInterfaceProps> = ({ 
  onNewPayment, 
  onNewEvent 
}) => {
  const { provider: walletProvider, isConnected } = useWallet();
  const { addToast } = useToast();
  const [monitoredContracts, setMonitoredContracts] = useState<ContractMonitor[]>([]);
  const [newContract, setNewContract] = useState({
    name: '',
    address: '',
    rpcUrl: '',
    abi: ''
  });
  const [isAddingContract, setIsAddingContract] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  // Load monitored contracts from localStorage on component mount
  useEffect(() => {
    const savedContracts = localStorage.getItem('advancedMonitoredContracts');
    if (savedContracts) {
      try {
        const parsed = JSON.parse(savedContracts);
        setMonitoredContracts(parsed);
      } catch (e) {
        console.error('Error parsing saved contracts:', e);
      }
    }
  }, []);

  // Save monitored contracts to localStorage when it changes
  useEffect(() => {
    localStorage.setItem('advancedMonitoredContracts', JSON.stringify(monitoredContracts));
  }, [monitoredContracts]);

  // Function to start monitoring a contract
  const startMonitoring = useCallback(async (contract: ContractMonitor) => {
    if (!walletProvider) {
      addToast({ 
        title: 'Wallet Required', 
        description: 'Please connect your wallet to start monitoring.', 
        type: 'error' 
      });
      return;
    }

    try {
      // Create a provider for the specific RPC URL
      const provider = new JsonRpcProvider(contract.rpcUrl);
      
      // Create contract instance
      const contractInterface = new Interface(contract.abi);
      const contractInstance = new Contract(contract.address, contractInterface, provider);
      
      // Listen for all events
      contractInstance.on('*', async (log: any) => {
        try {
          // Parse the event log
          const eventLog = log as EventLog;
          const block = await provider.getBlock(eventLog.blockNumber);
          
          const newEvent: NormalizedEvent = {
            id: crypto.randomUUID(),
            contractId: contract.id,
            contractName: contract.name,
            contractAddress: contract.address,
            network: contract.rpcUrl,
            eventName: eventLog.eventName || 'Unknown Event',
            args: normalizeEventArgs(eventLog.args),
            transactionHash: eventLog.transactionHash,
            blockNumber: eventLog.blockNumber,
            timestamp: block?.timestamp ? block.timestamp * 1000 : Date.now(),
          };
          
          // Update the contract's events
          setMonitoredContracts(prev => 
            prev.map(c => 
              c.id === contract.id 
                ? { ...c, events: [newEvent, ...c.events.slice(0, 49)] } // Keep last 50 events
                : c
            )
          );
          
          // Check if this is a BurnForPurchase event and parse as payment
          if (eventLog.eventName === 'BurnForPurchase') {
            const parsedEvent = await parsePaymentEvent(eventLog, provider);
            onNewPayment(parsedEvent);
            
            addToast({ 
              title: 'New Transaction Detected', 
              description: `From: ${parsedEvent.user.name} for ${parsedEvent.description}`, 
              type: 'success' 
            });
          } else {
            addToast({ 
              title: 'New Event Detected', 
              description: `${contract.name} - ${eventLog.eventName}`, 
              type: 'info' 
            });
          }
          
          if (onNewEvent) {
            onNewEvent({
              contractName: contract.name,
              eventName: eventLog.eventName || 'Unknown Event',
              args: eventLog.args,
              transactionHash: eventLog.transactionHash
            });
          }
        } catch (parseError) {
          console.error('Error parsing event:', parseError);
        }
      });

      // Update contract status
      setMonitoredContracts(prev => prev.map(c => 
        c.id === contract.id ? { ...c, isMonitoring: true } : c
      ));

      addToast({ 
        title: 'Monitoring Started', 
        description: `Started monitoring ${contract.name}`, 
        type: 'success' 
      });
    } catch (err) {
      console.error('Error starting monitoring:', err);
      addToast({ 
        title: 'Monitoring Error', 
        description: `Failed to start monitoring ${contract.name}`, 
        type: 'error' 
      });
    }
  }, [walletProvider, onNewPayment, onNewEvent, addToast]);

  // Normalize event arguments to remove numeric indices
  const normalizeEventArgs = (args: any) => {
    const normalized: Record<string, any> = {};
    for (const key in args) {
      if (isNaN(parseInt(key))) { // Filter out numeric array indices from ethers
        normalized[key] = args[key];
      }
    }
    return normalized;
  };

  // Function to stop monitoring a contract
  const stopMonitoring = useCallback((contractId: string) => {
    // Find the contract in the list
    const contract = monitoredContracts.find(c => c.id === contractId);
    if (!contract) return;

    // Update the UI state
    setMonitoredContracts(prev => prev.map(c => 
      c.id === contractId ? { ...c, isMonitoring: false } : c
    ));

    addToast({ 
      title: 'Monitoring Stopped', 
      description: `Stopped monitoring ${contract.name}`, 
      type: 'info' 
    });
  }, [monitoredContracts, addToast]);

  // Function to add a new contract
  const handleAddContract = () => {
    if (!newContract.name || !newContract.address || !newContract.rpcUrl || !newContract.abi) {
      setError('All fields are required');
      return;
    }

    if (!isAddress(newContract.address)) {
      setError('Invalid contract address');
      return;
    }

    try {
      // Parse ABI to ensure it's valid
      JSON.parse(newContract.abi);
    } catch {
      setError('Invalid ABI format');
      return;
    }

    const newContractObj: ContractMonitor = {
      id: Date.now().toString(),
      name: newContract.name,
      address: newContract.address,
      rpcUrl: newContract.rpcUrl,
      abi: JSON.parse(newContract.abi),
      isMonitoring: false,
      events: []
    };

    setMonitoredContracts(prev => [...prev, newContractObj]);
    setNewContract({ name: '', address: '', rpcUrl: '', abi: '' });
    setIsAddingContract(false);
    setError(null);
    addToast({ 
      title: 'Contract Added', 
      description: `Added ${newContract.name} to monitoring list`, 
      type: 'success' 
    });
  };

  // Function to remove a contract
  const handleRemoveContract = (contractId: string) => {
    setMonitoredContracts(prev => prev.filter(c => c.id !== contractId));
    addToast({ 
      title: 'Contract Removed', 
      description: 'Contract removed from monitoring list', 
      type: 'info' 
    });
  };

  // Function to toggle monitoring status
  const toggleMonitoring = (contractId: string) => {
    const contract = monitoredContracts.find(c => c.id === contractId);
    if (!contract) return;

    if (contract.isMonitoring) {
      stopMonitoring(contractId);
    } else {
      startMonitoring(contract);
    }
  };

  // Check network connectivity
  const checkNetworkConnectivity = async () => {
    setIsLoading(true);
    
    const results = await Promise.allSettled(
      monitoredContracts.map(async (contract) => {
        try {
          const provider = new JsonRpcProvider(contract.rpcUrl);
          await provider.getBlockNumber();
          return { id: contract.id, connected: true };
        } catch (error) {
          return { id: contract.id, connected: false };
        }
      })
    );

    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        const contractId = result.value.id;
        const isConnected = result.value.connected;
        
        if (!isConnected) {
          addToast({ 
            title: 'Network Error', 
            description: `Could not connect to RPC for ${monitoredContracts[index].name}`, 
            type: 'error' 
          });
        }
      }
    });

    setIsLoading(false);
  };

  return (
    <div className="space-y-6">
      {/* Main Monitor Panel */}
      <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <WifiIcon className="w-6 h-6 text-cyan-400" />
            <h2 className="text-xl font-semibold text-slate-300">Advanced Blockchain Interface</h2>
          </div>
          <button
            onClick={checkNetworkConnectivity}
            disabled={isLoading}
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-50"
          >
            {isLoading ? <RefreshIcon className="w-4 h-4 animate-spin" /> : <RefreshIcon className="w-4 h-4" />}
            Check Connectivity
          </button>
        </div>

        {!isConnected ? (
          <p className="text-sm text-slate-500">Connect your wallet to start monitoring blockchain events in real-time.</p>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-400">Contract Name</label>
                <input
                  type="text"
                  value={newContract.name}
                  onChange={(e) => setNewContract({...newContract, name: e.target.value})}
                  placeholder="e.g., Treasury Contract"
                  className="w-full bg-slate-800 border border-slate-700 rounded-md py-2 px-3 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-400">Contract Address</label>
                <input
                  type="text"
                  value={newContract.address}
                  onChange={(e) => setNewContract({...newContract, address: e.target.value})}
                  placeholder="0x..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-md py-2 px-3 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-400">RPC URL</label>
                <input
                  type="text"
                  value={newContract.rpcUrl}
                  onChange={(e) => setNewContract({...newContract, rpcUrl: e.target.value})}
                  placeholder="https://..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-md py-2 px-3 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-400">Contract ABI</label>
                <textarea
                  value={newContract.abi}
                  onChange={(e) => setNewContract({...newContract, abi: e.target.value})}
                  placeholder='[{"inputs": [...], "name": "BurnForPurchase", ...}]'
                  rows={2}
                  className="w-full bg-slate-800 border border-slate-700 rounded-md py-2 px-3 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 resize-none"
                />
              </div>
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}

            <div className="flex gap-2">
              <button
                onClick={handleAddContract}
                className="px-4 py-2 text-sm font-semibold rounded-md transition-all duration-200 bg-cyan-500 text-slate-950 hover:bg-cyan-400 shadow-md shadow-cyan-500/20"
              >
                Add Contract
              </button>
            </div>

            {monitoredContracts.length > 0 && (
              <div className="mt-4">
                <h3 className="text-lg font-medium text-slate-300 mb-2">Monitored Contracts</h3>
                <div className="space-y-2">
                  {monitoredContracts.map((contract) => (
                    <div 
                      key={contract.id} 
                      className="flex items-center justify-between p-3 bg-slate-800/50 rounded-md border border-slate-700"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-3 h-3 rounded-full ${contract.isMonitoring ? 'bg-green-500 animate-pulse' : 'bg-slate-500'}`}></div>
                        <div>
                          <div className="font-medium text-slate-200">{contract.name}</div>
                          <div className="text-xs text-slate-400 font-mono truncate max-w-xs">{contract.address}</div>
                        </div>
                        <div className="text-xs text-slate-500">
                          Events: <span className="font-semibold text-cyan-400">{contract.events.length}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleMonitoring(contract.id)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 ${
                            contract.isMonitoring 
                              ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30' 
                              : 'bg-green-500/20 text-green-400 hover:bg-green-500/30'
                          }`}
                        >
                          {contract.isMonitoring ? 'Stop' : 'Start'}
                        </button>
                        <button
                          onClick={() => {
                            setConfirmation({
                              isOpen: true,
                              title: 'Remove Contract',
                              message: `Are you sure you want to remove ${contract.name} from monitoring?`,
                              onConfirm: () => handleRemoveContract(contract.id)
                            });
                          }}
                          className="p-1.5 text-xs rounded-md transition-all duration-200 bg-slate-700 text-slate-400 hover:bg-red-500/20 hover:text-red-400"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        <div className="pt-4 border-t border-slate-800">
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <CheckCircleIcon className="w-4 h-4 text-green-500" />
            <span>Connected to blockchain</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-400 mt-1">
            <ClockIcon className="w-4 h-4 text-cyan-500" />
            <span>Real-time event monitoring</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-400 mt-1">
            <AlertTriangleIcon className="w-4 h-4 text-yellow-500" />
            <span>Automated transaction processing</span>
          </div>
        </div>
      </div>

      {/* Live Events Feed */}
      {monitoredContracts.some(c => c.events.length > 0) && (
        <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-4">
          <h3 className="text-lg font-semibold text-slate-300 mb-3">Live Event Feed</h3>
          <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
            {monitoredContracts.flatMap(contract => 
              contract.events.map(event => (
                <EventCard key={event.id} event={event} />
              ))
            ).sort((a, b) => b.timestamp - a.timestamp).slice(0, 20)} {/* Show most recent 20 events */}
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={!!confirmation?.isOpen}
        onClose={() => setConfirmation(null)}
        onConfirm={confirmation?.onConfirm || (() => {})}
        title={confirmation?.title || ''}
        message={confirmation?.message || ''}
      />
    </div>
  );
};