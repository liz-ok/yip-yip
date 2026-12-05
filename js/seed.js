/* Yip Yip: the starting data for a 2018 Honda Pilot EX-L AWD.

   Nothing in this file identifies one particular car, so it is safe to publish (the phone copy
   includes it). Appa's own details (VIN, history, the problem being watched) are in seed-mine.js,
   which stays on this Mac.

   Looked up on Dec 3-4, 2026:
   - NHTSA recall data
   - the 2018 Honda Pilot Owner's Manual (specifications and Maintenance Minder pages)
   - Honda service bulletins hosted by NHTSA
   Items with an id starting "seed-" come from these two files. Editing them in the app is fine:
   your edits are saved in data/appa.json and are never overwritten.
   To add new starting items later, add them here and raise seedVersion.
*/
(function () {
  'use strict';
  const YY = (window.YY = window.YY || {});

  YY.seed = {
    seedVersion: 2,

    car: {
      nickname: 'Appa',
      year: 2018,
      make: 'Honda',
      model: 'Pilot',
      nhtsaVehicleId: 10013, // NHTSA's own number for the 2018 Honda Pilot SUV AWD; used by the online update check
      trim: 'EX-L with Rear Entertainment, AWD',
      trimShort: 'EX-L AWD',
      trimCode: 'EXL-R',
      vin: '',
      plant: 'Lincoln, Alabama',
      engineShort: '3.5L V6, 280 hp',
      driveShort: '6-speed automatic, AWD',
      color: '',
      interior: '',
      plate: '',
      plateState: '',
      purchaseDate: '',
      purchaseMiles: '',
      inServiceDate: '',
      registrationDue: '',
      tireModel: '',
      tireDate: '',
      tireMiles: '',
      notes: '',

      vinParts: [],

      story: [],
      storyGaps: '',

      specs: [
        { id: 'seed-sp-engine', group: 'Powertrain', label: 'Engine', value: '3.5L V6, SOHC i-VTEC, direct injection', note: 'Engine code J35Y6' },
        { id: 'seed-sp-power', group: 'Powertrain', label: 'Power', value: '280 hp at 6,000 rpm\n262 lb-ft at 4,700 rpm' },
        { id: 'seed-sp-trans', group: 'Powertrain', label: 'Transmission', value: '6-speed automatic', note: 'The shift-lever gearbox, not the 9-speed push-button one on Touring and Elite' },
        { id: 'seed-sp-drive', group: 'Powertrain', label: 'Drivetrain', value: 'All-wheel drive (i-VTM4)' },
        { id: 'seed-sp-fuel', group: 'Powertrain', label: 'Fuel', value: 'Regular unleaded, 87 octane or higher\n19.5 gallon tank' },
        { id: 'seed-sp-mpg', group: 'Powertrain', label: 'EPA fuel economy', value: '18 city / 26 highway / 21 combined mpg' },
        { id: 'seed-sp-tow', group: 'Powertrain', label: 'Towing', value: '3,500 lb as built\n5,000 lb with Honda’s ATF cooler accessory', note: 'Owner’s manual' },

        { id: 'seed-sp-tire', group: 'Wheels and tires', label: 'Tire size', value: '245/60R18 105H' },
        { id: 'seed-sp-psi', group: 'Wheels and tires', label: 'Tire pressure', value: '32 psi front and rear, cold', note: 'Also on the sticker inside the driver’s door' },
        { id: 'seed-sp-wheel', group: 'Wheels and tires', label: 'Wheels', value: '18 x 8J alloy' },
        { id: 'seed-sp-lug', group: 'Wheels and tires', label: 'Lug nut torque', value: '94 lb-ft (127 N·m)' },
        { id: 'seed-sp-spare', group: 'Wheels and tires', label: 'Spare', value: 'Compact T165/80D17, 60 psi' },

        { id: 'seed-sp-oil', group: 'Fluids and capacities', label: 'Engine oil', value: '0W-20\n5.7 qt with filter, 5.4 qt without', note: 'Drain bolt 29 lb-ft' },
        { id: 'seed-sp-atf', group: 'Fluids and capacities', label: 'Transmission fluid', value: 'Honda ATF DW-1\n3.3 qt per drain-and-fill', note: 'Check the level hot (176°F or more). Honda warns that overfilling causes overheating.' },
        { id: 'seed-sp-transfer', group: 'Fluids and capacities', label: 'Transfer case', value: 'Honda Hypoid Gear Oil HGO-1\n0.45 qt' },
        { id: 'seed-sp-diff', group: 'Fluids and capacities', label: 'Rear differential', value: 'Honda Dual Pump Fluid II (DPSF-II)\n1.92 qt', note: 'Honda bulletin 24-048 adds an air-bleed step after refilling' },
        { id: 'seed-sp-coolant', group: 'Fluids and capacities', label: 'Coolant', value: 'Honda Long Life Antifreeze/Coolant Type 2\n1.88 gal including the reserve tank' },
        { id: 'seed-sp-brake', group: 'Fluids and capacities', label: 'Brake fluid', value: 'Honda Heavy Duty DOT 3' },

        { id: 'seed-sp-oilfilter', group: 'Parts cheat sheet', label: 'Oil filter', value: 'Honda 15400-PLM-A02' },
        { id: 'seed-sp-airfilter', group: 'Parts cheat sheet', label: 'Engine air filter', value: 'Honda 17220-5J6-A10' },
        { id: 'seed-sp-cabin', group: 'Parts cheat sheet', label: 'Cabin air filter', value: 'Honda 80292-SDA-407' },
        { id: 'seed-sp-plugs', group: 'Parts cheat sheet', label: 'Spark plugs', value: 'NGK DILZKR7B11G (six)' },
        { id: 'seed-sp-wipers', group: 'Parts cheat sheet', label: 'Wiper blades', value: 'Driver 26 in (650 mm)\nPassenger and rear: measure first', note: 'Check: sources disagree on the passenger and rear lengths' },
        { id: 'seed-sp-battery', group: 'Parts cheat sheet', label: '12V battery', value: 'Read the label on the one fitted', note: 'Check: Honda’s catalog lists an H6 (Group 48) for this trim, some parts stores list 24F' },
        { id: 'seed-sp-fob', group: 'Parts cheat sheet', label: 'Key fob battery', value: 'CR2032' },

        { id: 'seed-sp-seats', group: 'Size and capacity', label: 'Seating', value: '8, in three rows' },
        { id: 'seed-sp-weight', group: 'Size and capacity', label: 'Curb weight', value: '4,301 lb', note: 'GVWR 5,842 lb' },
        { id: 'seed-sp-cargo', group: 'Size and capacity', label: 'Cargo space', value: '16.5 / 46.8 / 83.8 cu ft', note: 'Behind the third, second and first row' },
        { id: 'seed-sp-wb', group: 'Size and capacity', label: 'Wheelbase', value: '111.0 in' },

        { id: 'seed-sp-airbags', group: 'Safety equipment', label: 'Airbags', value: 'Front, front side, and side curtains for all three rows' },
        { id: 'seed-sp-stability', group: 'Safety equipment', label: 'Brakes and stability', value: 'ABS, stability control, traction control' },
        { id: 'seed-sp-assist', group: 'Safety equipment', label: 'Driver assists', value: 'Listed for this VIN: adaptive cruise, forward collision warning, automatic braking, lane keeping, blind spot monitor', note: 'Check: on a 2018 EX-L most of these came with the Honda Sensing option' },
        { id: 'seed-sp-other', group: 'Safety equipment', label: 'Also fitted', value: 'Backup camera, push-button start, daytime running lights, Apple CarPlay and Android Auto' },
      ],
      specsSource: 'Sources: NHTSA VIN decode, the 2018 Pilot Owner’s Manual, Honda’s press specifications and parts catalog. Rows marked “Check” could not be confirmed for this exact car. Tap the pencil on any row to correct it.',
    },

    odometer: [],

    fuel: [],

    services: [],

    /* Typical intervals. The car's own Maintenance Minder has the final say. */
    schedule: [
      { id: 'seed-oil', title: 'Engine oil and filter', code: 'Minder A / B', everyMiles: 7500, everyMonths: 12, notes: '0W-20, 5.7 qt with filter (15400-PLM-A02). Go by the Maintenance Minder if it asks sooner; change yearly even if it has not asked.', enabled: true },
      { id: 'seed-rotate', title: 'Tire rotation', code: 'Minder 1', everyMiles: 7500, notes: 'With each oil service. Lug nuts 94 lb-ft, pressures 32 psi.', enabled: true },
      { id: 'seed-inspect', title: 'Brake and underbody inspection', code: 'Minder B', everyMiles: 15000, everyMonths: 24, category: 'inspection', notes: 'Front and rear brakes, parking brake, tie rods and boots, suspension, driveshaft boots, brake hoses, exhaust, fuel lines, all fluid levels.', enabled: true },
      { id: 'seed-airfilter', title: 'Engine air filter', code: 'Minder 2', everyMiles: 30000, everyMonths: 24, notes: 'Part 17220-5J6-A10. Every 15,000 mi in dusty conditions. Drive belt gets inspected at the same time.', enabled: true },
      { id: 'seed-cabin', title: 'Cabin air filter', code: 'Minder 2', everyMiles: 30000, everyMonths: 24, notes: 'Part 80292-SDA-407, behind the glove box. Every 15,000 mi in dusty or sooty air.', enabled: true },
      { id: 'seed-atf', title: 'Transmission fluid', code: 'Minder 3', everyMiles: 30000, notes: 'Honda ATF DW-1, 3.3 qt per drain-and-fill; typical interval 30,000 to 45,000 mi. Check the level with the fluid hot (176°F or more): Honda warns that overfilling causes overheating.', enabled: true },
      { id: 'seed-transfer', title: 'Transfer case fluid', code: 'Minder 3', everyMiles: 30000, notes: 'Honda HGO-1, 0.45 qt. Done together with the transmission fluid.', enabled: true },
      { id: 'seed-reardiff', title: 'Rear differential fluid', code: 'Minder 6', everyMiles: 30000, notes: 'Honda Dual Pump Fluid II, 1.92 qt, with the air-bleed step from bulletin 24-048. The Minder often asks for this sooner, around 15,000 mi.', enabled: true },
      { id: 'seed-brakefluid', title: 'Brake fluid', code: 'Every 3 years', everyMonths: 36, notes: 'Honda Heavy Duty DOT 3. By time, whatever the Minder says (owner’s manual).', enabled: true },
      { id: 'seed-timing', title: 'Timing belt and water pump', code: 'Minder 4', everyMiles: 105000, everyMonths: 84, firstMiles: 105000, firstMonths: 84, category: 'maintenance', notes: 'The big one: typically 100,000 to 105,000 mi or 7 years, and 60,000 mi if the car lives in extreme heat or cold or tows. Honda’s schedule has the water pump inspected and the valve clearance checked at the same visit; many shops replace the pump and tensioner while they are in there. If the belt fails the engine can be badly damaged, so do not stretch it. Recall 19V-298 replaced some early 2018 belts; a dealer can tell you whether Appa’s was one.', enabled: true },
      { id: 'seed-plugs', title: 'Spark plugs', code: 'Minder 4', everyMiles: 105000, everyMonths: 84, firstMiles: 105000, firstMonths: 84, category: 'maintenance', notes: 'Six NGK DILZKR7B11G iridium plugs. Honda lists them in the same Minder 4 service as the timing belt, typically 100,000 to 105,000 mi or 7 years, but they can be done on their own.', enabled: true },
      { id: 'seed-coolant', title: 'Engine coolant', code: 'Minder 5', everyMiles: 60000, everyMonths: 60, firstMiles: 120000, firstMonths: 120, notes: 'Honda Type 2 coolant. Dealer guidance: first change around 120,000 mi or 10 years, then every 60,000 mi or 5 years.', enabled: true },
      { id: 'seed-wipers', title: 'Wiper blades', code: '', everyMonths: 12, notes: 'The manual says to check them every 6 months.', enabled: true },
      { id: 'seed-battery', title: '12V battery test', code: '', everyMonths: 12, category: 'inspection', notes: 'Most parts stores test for free. Batteries usually last 3 to 5 years.', enabled: true },
      { id: 'seed-wash', kind: 'wash', title: 'Car wash', code: '', everyDays: 28, notes: 'Every four weeks to start with. Change the interval to suit.', enabled: true },
      { id: 'seed-recallcheck', title: 'Recall check by VIN', code: '', everyMonths: 6, lastDate: '', category: 'inspection', notes: 'New recalls get added over time. Takes a minute on NHTSA’s or Honda’s lookup (links under Problems).', enabled: true },
    ],

    problems: [],

    recalls: [
      {
        id: 'seed-rc-18v221', campaign: '18V-221', hondaCode: 'D0S / T0T', date: '2018-04-05', component: 'Seats', title: 'Front seat rails: faulty rivets',
        summary: 'The front power seats may have been built with improperly made rivets. In a crash the rivets can break and the seat may not stay fixed to the floor.',
        remedy: 'Dealers replace the driver and front passenger seat slide rail frames.', status: 'unknown', note: '',
      },
      {
        id: 'seed-rc-19v298', campaign: '19V-298', hondaCode: 'L4M', date: '2019-04-12', component: 'Engine: timing belt', title: 'Timing belt teeth can separate',
        summary: 'Teeth can separate from the timing belt, which can stall the engine.',
        remedy: 'Dealers inspect and replace any affected timing belt, and repair engine damage if they find it.', status: 'unknown', note: '',
      },
      {
        id: 'seed-rc-21v932', campaign: '21V-932', hondaCode: 'PBV', date: '2021-11-29', component: 'Hood', title: 'Hood latch striker',
        summary: 'The hood latch striker can become damaged and separate from the hood, letting the hood open while driving.',
        remedy: 'Dealers repair the striker, or replace the hood if needed.', status: 'unknown', note: '',
      },
      {
        id: 'seed-rc-23v751', campaign: '23V-751', hondaCode: 'XG1 / GG0', date: '2023-11-13', component: 'Engine: connecting rod bearings', title: 'Connecting rod bearing wear',
        summary: 'A manufacturing error can let a connecting rod bearing wear and seize, damaging the engine. The engine may run badly or stall.',
        remedy: 'Dealers inspect, then repair or replace the engine as needed.', applies: 'Covers certain 2016 and 2018–2019 Pilots.', status: 'unknown', note: '',
      },
      {
        id: 'seed-rc-23v858', campaign: '23V-858', hondaCode: 'KGC / KGD', date: '2023-12-19', component: 'Fuel pump', title: 'Fuel pump can fail',
        summary: 'The fuel pump inside the tank may fail, which can stall the engine while driving.',
        remedy: 'Dealers replace the fuel pump module.', status: 'unknown', note: '',
      },
      {
        id: 'seed-rc-26v332', campaign: '26V-332', hondaCode: '', date: '2026-05-22', component: 'Air bags: passenger seat sensor', title: 'Front passenger seat weight sensor',
        summary: 'The front passenger seat weight sensor may crack and short circuit, which can make the air bags deploy unintentionally during a crash.',
        remedy: 'Dealers replace the seat weight sensors. Owner letters went out in July 2026.', status: 'unknown', note: '',
      },
      {
        id: 'seed-rc-26v365', campaign: '26V-365', hondaCode: 'AOU / AOT', date: '2026-06-04', component: 'Rear subframe', title: 'Rear subframe corrosion (salt-belt states)',
        summary: 'The rear subframe can corrode at the suspension mounting points, which can lead to rear suspension parts failing.',
        remedy: 'Dealers inspect the rear subframe, fit a reinforcement kit, and repair or replace parts as needed. Owner letters went out in November 2026.',
        applies: 'Only for cars sold in certain salt-belt states, New York included.',
        status: 'unknown', note: '',
      },
    ],

    insurance: {
      company: '', policyNumber: '', naic: '', insured: '', effective: '', expires: '',
      claimsPhone: '', roadsidePhone: '', servicePhone: '', agentName: '', agentPhone: '',
      coverage: '', notes: '', cardFront: '', cardBack: '',
    },

    incidents: [],

    resources: [
      { id: 'seed-r-om', category: 'Official manuals', title: '2018 Pilot Owner’s Manual (PDF, 695 pages)', url: 'https://techinfo.honda.com/rjanisis/pubs/OM/AH/ATG71818OM/enu/ATG71818OM.PDF', note: 'Specifications start near page 669; the Maintenance Minder codes are on page 589.' },
      { id: 'seed-r-og', category: 'Official manuals', title: '2018 Pilot Owner’s Guide: the quick version (PDF)', url: 'https://techinfo.honda.com/rjanisis/pubs/QS/AH/ATG71818OG/enu/ATG71818OG.PDF', note: 'Dashboard lights, basic controls, what to do in an emergency.' },
      { id: 'seed-r-warranty', category: 'Official manuals', title: '2018 Honda warranty booklet (PDF)', url: 'https://owners.honda.com/documentum/Warranty/Handbooks/2018_Honda_Warranty_Basebook_AWL05251_FINAL.pdf', note: '' },
      { id: 'seed-r-mygarage', category: 'Official manuals', title: 'Honda MyGarage: all manuals for a 2018 Pilot', url: 'https://mygarage.honda.com/s/manuals-search?brand=honda&Year=2018&Model=Pilot', note: 'Pick the EX-L trim to see every booklet Honda publishes for it.' },

      { id: 'seed-r-minder', category: 'Maintenance', title: 'How the Maintenance Minder works (Honda)', url: 'https://mygarage.honda.com/s/honda-maintenance-minder', note: 'What the A, B and 1 to 6 codes on the dash are asking for.' },
      { id: 'seed-r-specs', category: 'Maintenance', title: '2018 Pilot specifications and features (Honda)', url: 'https://hondanews.com/en-US/honda-automobiles/releases/release-6ba8946164644879a545e796b38d248c-2018-honda-pilot-specifications-features', note: 'Honda’s full spec sheet for every 2018 trim.' },
      { id: 'seed-r-diff', category: 'Maintenance', title: 'Honda bulletin 24-048: rear differential fluid and bleed (PDF)', url: 'https://static.nhtsa.gov/odi/tsbs/2024/MC-11011045-0001.pdf', note: 'The correct fill amount and the air-bleed step.' },
      { id: 'seed-r-epa', category: 'Maintenance', title: 'EPA fuel economy for the 2018 Pilot AWD', url: 'https://www.fueleconomy.gov/feg/Find.do?action=sbs&id=39796', note: '' },

      { id: 'seed-r-23078', category: 'Torque converter (P0741)', title: 'Honda bulletin 23-078: torque converter warranty extension (PDF)', url: 'https://static.nhtsa.gov/odi/tsbs/2025/MC-11019252-0001.pdf', note: 'The one to show a dealer. 2017–18 Pilot 6-speed, P0741 stored, 10 years or 150,000 miles.' },
      { id: 'seed-r-23078-letter', category: 'Torque converter (P0741)', title: 'Honda’s owner letter for 23-078 (PDF)', url: 'https://static.nhtsa.gov/odi/tsbs/2025/MC-11019898-0002.pdf', note: 'Says later owners are covered and that earlier paid repairs can be reimbursed.' },
      { id: 'seed-r-23078-form', category: 'Torque converter (P0741)', title: 'Reimbursement form for 23-078 (PDF)', url: 'https://static.nhtsa.gov/odi/tsbs/2025/MC-11019893-0001.pdf', note: '' },
      { id: 'seed-r-23073', category: 'Torque converter (P0741)', title: 'Honda bulletin 23-073: “Transmission temp too hot” message (PDF)', url: 'https://static.nhtsa.gov/odi/tsbs/2023/MC-10242219-0001.pdf', note: '2016–20 Pilot 6-speed: software update plus three ATF changes. A related but different fix.' },

      { id: 'seed-r-nhtsa', category: 'Recalls and safety', title: 'NHTSA recall lookup', url: 'https://www.nhtsa.gov/recalls', note: 'Paste the VIN. Shows only recalls that are still open.' },
      { id: 'seed-r-hondarecall', category: 'Recalls and safety', title: 'Honda recall lookup', url: 'https://mygarage.honda.com/s/recall-search?brand=honda', note: '' },
      { id: 'seed-r-complaints', category: 'Recalls and safety', title: 'NHTSA: complaints and investigations for the 2018 Pilot AWD', url: 'https://www.nhtsa.gov/vehicle/2018/HONDA/PILOT/SUV/AWD#complaints', note: 'What other owners have reported.' },

      { id: 'seed-r-yt-oil', category: 'How-to guides', title: 'Oil change on a 2016–2022 Pilot (TRQ, video)', url: 'https://www.youtube.com/watch?v=3uQkMQtAezU', note: '' },
      { id: 'seed-r-yt-atf1', category: 'How-to guides', title: '6-speed transmission fluid service (Koolbob2, video)', url: 'https://www.youtube.com/watch?v=x0QFmmCaFf0', note: '' },
      { id: 'seed-r-yt-atf2', category: 'How-to guides', title: 'Transmission fluid change, 2016–2020 Pilot (Minute DIY Videos)', url: 'https://www.youtube.com/watch?v=MlDW54scywA', note: '' },
      { id: 'seed-r-yt-diff', category: 'How-to guides', title: 'Rear differential fluid with the bleed step (Owen Lucas, video)', url: 'https://www.youtube.com/watch?v=VTcKfUAJmoU', note: '' },
      { id: 'seed-r-yt-cabin', category: 'How-to guides', title: 'Cabin air filter (PYR Automotive, video)', url: 'https://www.youtube.com/watch?v=Tvvf5X4Lq38', note: '' },
      { id: 'seed-r-yt-air', category: 'How-to guides', title: 'Engine air filter (Paul Naylor, video)', url: 'https://www.youtube.com/watch?v=UP5qM3ysiLs', note: '' },
      { id: 'seed-r-cck', category: 'How-to guides', title: 'CarCareKiosk: oil change walk-through', url: 'https://www.carcarekiosk.com/video/2016_Honda_Pilot_EX-L_3.5L_V6/oil/change_oil_and_oil_filter', note: 'Filmed on a 2016 EX-L, same engine and layout.' },

      { id: 'seed-r-roadside', category: 'Help on the road', kind: 'phone', title: 'Honda Roadside Assistance', phone: '(866) 864-5211', url: '', note: 'Free only during the original 3-year / 36,000-mile warranty, so expect to pay per call now.' },
      { id: 'seed-r-campaign', category: 'Help on the road', kind: 'phone', title: 'Honda recalls and campaigns line', phone: '1-888-234-2138', url: '', note: 'The number on recall letters and on the 23-078 torque converter letter.' },
      { id: 'seed-r-customer', category: 'Help on the road', kind: 'phone', title: 'Honda customer service', phone: '(800) 999-1009', url: '', note: '' },
    ],

    removedSeedIds: [],
    settings: { autoCheck: true },
  };

  /* Fixed reference text shown in the app (not part of your saved data). */
  YY.content = {
    roadside: [{ label: 'Honda Roadside', phone: '(866) 864-5211' }],

    crashChecklist: [
      'Get safe first. Hazards on, move out of traffic if the car still drives, and check everyone for injuries.',
      'Call 911 if anyone is hurt, the road is blocked, or the other driver leaves or has no insurance.',
      'If it is safe, photograph everything before the cars move: all vehicles, plates, damage, the road, street signs.',
      'Swap details with the other driver: name, phone, licence number, plate, insurer and policy number.',
      'Get names and numbers from witnesses, and the officer’s name and report number if police attend.',
      'Stick to the facts with everyone at the scene. Leave fault for the insurers to work out.',
      'Call your insurer’s claims line as soon as you can, then record it under Incidents here while it is fresh.',
    ],

    mileageOptions: [
      {
        title: 'Type it in when you park',
        tag: 'Built in',
        tone: 'ok',
        body: 'Tap Update on the home screen and enter the number. Any service, car wash, problem entry or incident you log with mileage counts as a reading too. In between, Yip Yip estimates from your recent pace.',
      },
      {
        title: 'An iPhone Shortcut that asks as you leave the car',
        tag: 'Free',
        tone: 'ok',
        body: 'In the Shortcuts app, make a personal automation with the CarPlay trigger set to “Disconnects” (CarPlay is standard on the EX-L). Give it two actions: Ask for Input (Number, “Odometer?”), then Open URL with this app’s address followed by ?odo= and that number. It works whenever the phone can reach Yip Yip, so at home on Wi-Fi with the Mac running it. The README has the steps.',
      },
      {
        title: 'Automatic GPS trip apps',
        tag: 'Free tiers',
        tone: 'info',
        body: 'MileIQ (40 free drives a month), Everlance (30) and Driversnote (15) notice when you drive and add up the distance. They measure trips, not the odometer, so type in a real reading now and then to pull the estimate back in line.',
      },
      {
        title: 'A Bluetooth OBD-II reader',
        tag: 'Extra hardware',
        tone: 'info',
        body: 'A reader in the port under the dash lets a phone app talk to the car’s computer. Do not count on it for the odometer: that reading only became a required standard from 2019 models, and nobody has confirmed it on a 2018 Pilot. It earns its place another way, by showing stored and pending codes and freeze-frame data for P0741. OBD Fusion’s iPhone list includes the Veepeak OBDCheck BLE+ and OBDLink MX+.',
      },
      {
        title: 'HondaLink',
        tag: 'Not on this car',
        tone: 'muted',
        body: 'Honda’s compatibility checker lists only the Basic package for every 2018 Pilot: guides, service booking, roadside help and recall notices. There is no remote odometer.',
      },
    ],
  };

  // A copy of the starting data as every device has it, before seed-mine.js adds to it. Syncing uses it
  // as the common ancestor the first time two copies meet.
  YY.seedBase = JSON.parse(JSON.stringify(YY.seed));
})();
