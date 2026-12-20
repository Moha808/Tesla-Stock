export const STARTER_INVESTMENT_PRODUCTS = [
  {
    productId: 'mobility_liquidity_reserve_60d',
    name: 'TSLA Mobility Liquidity Reserve (60D)',
    description:
      'Entry-tier, short-duration allocation operating at 0.25x dampened sensitivity to NASDAQ:TSLA market movements for lower volatility exposure.',
    minimumAmount: 250,
    maximumAmount: 50000,
    duration: '60 Days',
    durationDays: 60,
    participationRate: 0.25,
    returnMethodology:
      '0.25x dampened market-linked sleeve reflecting verified NASDAQ:TSLA movement over 60 days. No guaranteed profit is promised.',
    exposureType: '0.25x Low-Volatility Structured Allocation',
    riskDisclosure:
      'Subject to operational, market, and counterparty risks. Review applicable product terms prior to allocating capital.',
    status: 'active',
  },
  {
    productId: 'tsla_gigafactory_expansion_120d',
    name: 'TSLA Gigafactory Growth Sleeve (120D)',
    description:
      'Mid-tier allocation tracking Tesla global manufacturing and supply-chain market benchmarks at 0.60x moderated TSLA sensitivity.',
    minimumAmount: 500,
    maximumAmount: 75000,
    duration: '120 Days',
    durationDays: 120,
    participationRate: 0.6,
    returnMethodology:
      '0.60x moderated benchmark tracking linked to verified NASDAQ:TSLA performance over 120 days, including downside market movement.',
    exposureType: '0.60x Indirect TSLA Manufacturing Benchmark',
    riskDisclosure:
      'Capital is at risk. Indirect allocation does not convey direct Tesla, Inc. share ownership or fixed returns.',
    status: 'active',
  },
  {
    productId: 'ev_battery_supply_180d',
    name: 'TSLA EV & Battery Supply Chain (180D)',
    description:
      'Diversified thematic sleeve modeling electric vehicle production and battery storage exposure at 0.75x sensitivity to TSLA market benchmarks.',
    minimumAmount: 600,
    maximumAmount: 150000,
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
    productId: 'tsla_structured_sleeve_90d',
    name: 'TSLA Market-Linked Core Sleeve (90D)',
    description:
      'Direct 1.00x index-linked allocation tracking verified NASDAQ:TSLA market performance over a 90-day window. Increases or decreases proportionally with live TSLA movements.',
    minimumAmount: 800,
    maximumAmount: 250000,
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
    productId: 'tsla_clean_energy_grid_270d',
    name: 'TSLA Energy Storage & Megapack Index (270D)',
    description:
      'Extended-horizon allocation aligned with utility-scale storage and grid expansion at 1.15x sensitivity to NASDAQ:TSLA market telemetry.',
    minimumAmount: 1000,
    maximumAmount: 350000,
    duration: '270 Days',
    durationDays: 270,
    participationRate: 1.15,
    returnMethodology:
      '1.15x benchmark sensitivity linked to verified NASDAQ:TSLA market performance over 270 days. Losses and gains move proportionally with market telemetry.',
    exposureType: '1.15x Extended TSLA Energy Benchmark',
    riskDisclosure:
      'Higher sensitivity amplifies both market gains and losses. Capital is at risk with no guaranteed return.',
    status: 'active',
  },
  {
    productId: 'tsla_autonomy_ai_365d',
    name: 'TSLA Autonomy & Robotics Benchmark (365D)',
    description:
      'Annual structured allocation following TSLA autonomous mobility and AI software milestones at 1.30x TSLA benchmark sensitivity.',
    minimumAmount: 10000,
    maximumAmount: 500000,
    duration: '365 Days',
    durationDays: 365,
    participationRate: 1.3,
    returnMethodology:
      '1.30x annual benchmark valuation derived from verified NASDAQ:TSLA closing prices. Exposure is strictly indirect and non-guaranteed.',
    exposureType: '1.30x Annual TSLA Growth Benchmark',
    riskDisclosure:
      'Long-duration amplified market exposure carries substantial volatility and principal loss risk.',
    status: 'active',
  },
  {
    productId: 'tsla_institutional_equity_note_365d',
    name: 'TSLA Institutional Capital Note (365D)',
    description:
      'High-capacity structured allocation designed for larger portfolios at 1.50x amplified sensitivity to verified NASDAQ:TSLA market swings.',
    minimumAmount: 20000,
    maximumAmount: 1000000,
    duration: '365 Days',
    durationDays: 365,
    participationRate: 1.5,
    returnMethodology:
      '1.50x amplified benchmark tracking against verified NASDAQ:TSLA performance over 365 days; losses and gains scale proportionally.',
    exposureType: '1.50x Amplified Indirect TSLA Benchmark',
    riskDisclosure:
      'High-volatility allocation suitable only for investors who understand amplified downside risk. No guaranteed payout is offered.',
    status: 'active',
  },
];

export const STARTER_CRYPTO_ASSETS = [
  {
    assetId: 'btc_mainnet',
    symbol: 'BTC',
    name: 'Bitcoin',
    network: 'BTC (Bitcoin Mainnet)',
    walletAddress: 'CONFIGURE_ADMIN_BTC_WALLET_ADDRESS',
    qrCodeUrl: '',
    instructions:
      'Send BTC on Bitcoin Mainnet only. Scan the QR code or copy the configured address, then submit your transaction hash for administrator verification.',
    enabled: false,
  },
  {
    assetId: 'usdt_trc20',
    symbol: 'USDT',
    name: 'Tether USD',
    network: 'TRON (TRC20)',
    walletAddress: 'CONFIGURE_ADMIN_USDT_WALLET_ADDRESS',
    qrCodeUrl: '',
    instructions:
      'Send USDT on TRON (TRC20) only. Scan the QR code or copy the configured address, then submit your transaction hash for administrator verification.',
    enabled: false,
  },
];
