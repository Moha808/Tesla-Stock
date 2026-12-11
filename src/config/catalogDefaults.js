export const STARTER_INVESTMENT_PRODUCTS = [
  {
    productId: 'tsla_structured_sleeve_90d',
    name: 'TSLA Market-Linked Structured Sleeve (90D)',
    description:
      'Direct 1.00x index-linked allocation tracking verified NASDAQ:TSLA market performance over a 90-day window. Increases or decreases proportionally with live TSLA movements.',
    minimumAmount: 500,
    maximumAmount: 100000,
    duration: '90 Days',
    durationDays: 90,
    participationRate: 1.0,
    returnMethodology:
      '1.00x benchmark tracking linked to verified NASDAQ:TSLA price movement since allocation entry. Both gains and losses reflect real TSLA market performance.',
    exposureType: '1.00x Indirect TSLA Benchmark Tracking',
    riskDisclosure:
      'Capital is at risk. Exposure is indirect and subject to equity volatility and liquidity constraints. Past TSLA market performance does not guarantee future results.',
    status: 'active',
  },
  {
    productId: 'ev_battery_supply_180d',
    name: 'EV & Battery Supply Chain Allocation (180D)',
    description:
      'Diversified thematic sleeve modeling global electric vehicle production and battery storage exposure at 0.75x moderated sensitivity to TSLA market benchmarks.',
    minimumAmount: 1000,
    maximumAmount: 250000,
    duration: '180 Days',
    durationDays: 180,
    participationRate: 0.75,
    returnMethodology:
      '0.75x moderated benchmark valuation linked to verified TSLA & EV sector movements since entry.',
    exposureType: '0.75x Moderated EV Thematic Basket',
    riskDisclosure:
      'Subject to sector concentration risk, commodity price swings, and interest rate sensitivity. No fixed or guaranteed return is promised.',
    status: 'active',
  },
  {
    productId: 'mobility_liquidity_reserve_60d',
    name: 'Mobility Liquidity Reserve Note (60D)',
    description:
      'Short-duration low-volatility structured capital allocation operating at 0.25x dampened sensitivity to TSLA market swings.',
    minimumAmount: 250,
    maximumAmount: 50000,
    duration: '60 Days',
    durationDays: 60,
    participationRate: 0.25,
    returnMethodology:
      '0.25x dampened market-linked sleeve designed for lower volatility exposure over 60 days.',
    exposureType: '0.25x Low-Volatility Structured Allocation',
    riskDisclosure:
      'Subject to operational, market, and counterparty risks. Review applicable product terms prior to allocating capital.',
    status: 'active',
  },
];

export const STARTER_CRYPTO_ASSETS = [
  {
    assetId: 'btc_mainnet',
    symbol: 'BTC',
    name: 'Bitcoin',
    network: 'Bitcoin Mainnet',
    walletAddress: 'CONFIGURE_ADMIN_BTC_WALLET_ADDRESS',
    instructions:
      'Send BTC on Bitcoin Mainnet only. Enter your transaction hash after broadcast for independent administrator verification.',
    enabled: false,
  },
  {
    assetId: 'eth_erc20',
    symbol: 'ETH',
    name: 'Ethereum',
    network: 'Ethereum ERC-20',
    walletAddress: 'CONFIGURE_ADMIN_ETH_WALLET_ADDRESS',
    instructions:
      'Send ETH via Ethereum ERC-20 only. Enter your 0x transaction hash after confirmation.',
    enabled: false,
  },
  {
    assetId: 'usdt_erc20',
    symbol: 'USDT',
    name: 'Tether USD',
    network: 'Ethereum ERC-20',
    walletAddress: 'CONFIGURE_ADMIN_USDT_WALLET_ADDRESS',
    instructions:
      'Send USDT (ERC-20) matching the exact USD deposit amount and submit your transaction hash.',
    enabled: false,
  },
];
