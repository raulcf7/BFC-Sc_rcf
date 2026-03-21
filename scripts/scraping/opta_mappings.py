"""
Opta F24 Event Type and Qualifier ID Mappings.
Translates numeric IDs from Opta/Perform feed data into human-readable names.

Sources cross-referenced:
  - Official Opta F24 Feed Specification (via DocDroid)
  - tomh05/football-scores GitHub (opta-events.csv + opta-qualifiers.json)
  - znstrider/opta_event_ids_and_names GitHub
  - statsperform.com documentation
"""

# ============================================================================
# EVENT TYPE MAPPINGS (typeId -> name)
# Verified against official Opta F24 event CSV
# ============================================================================
EVENT_TYPES = {
    1: "Pass",
    2: "Offside Pass",
    3: "Take On",
    4: "Foul",
    5: "Out",
    6: "Corner Awarded",
    7: "Tackle",
    8: "Interception",
    9: "Turnover",
    10: "Save",
    11: "Claim",
    12: "Clearance",
    13: "Miss",
    14: "Post",
    15: "Attempt Saved",
    16: "Goal",
    17: "Card",
    18: "Player Off",
    19: "Player On",
    20: "Player Retired",
    21: "Player Returns",
    22: "Player Becomes Goalkeeper",
    23: "Goalkeeper Becomes Player",
    24: "Condition Change",
    25: "Official Change",
    27: "Start Delay",
    28: "End Delay",
    30: "End",
    32: "Start",
    34: "Team Set Up",
    35: "Player Changed Position",
    36: "Player Changed Jersey",
    37: "Collection End",
    38: "Temp_Goal",
    39: "Temp_Attempt",
    40: "Formation Change",
    41: "Punch",
    42: "Good Skill",
    43: "Deleted Event",
    44: "Aerial",
    45: "Challenge",
    47: "Rescinded Card",
    49: "Ball Recovery",
    50: "Dispossessed",
    51: "Error",
    52: "Keeper Pick-up",
    53: "Cross Not Claimed",
    54: "Smother",
    55: "Offside Provoked",
    56: "Shield Ball Opp",
    57: "Foul Throw-in",
    58: "Penalty Faced",
    59: "Keeper Sweeper",
    60: "Chance Missed",
    61: "Ball Touch",
    63: "Temp_Save",
    64: "Resume",
    65: "Contentious Referee Decision",
    66: "Possession Loss",
    67: "50/50",
    68: "Referee Drop Ball",
    69: "Failed Touch",
    70: "Offside",
    71: "Shield Ball",
    72: "Keeper Throw",
    73: "Chance",
    74: "Injury Clearance",
    75: "Tackle",
    76: "Attendance",
    77: "Referee Stop",
}

# ============================================================================
# QUALIFIER MAPPINGS (qualifierId -> name)
# NOTE: Opta qualifiers are CONTEXT-DEPENDENT. The same qualifierId can mean
# different things depending on the event type. This mapping provides the
# MOST COMMON / PRIMARY name for each qualifier ID.
#
# Verified against tomh05/football-scores opta-qualifiers.json
# ============================================================================
QUALIFIERS = {
    # --- Pass qualifiers ---
    1: "Long Ball",
    2: "Cross",
    3: "Head Pass",
    4: "Through Ball",
    5: "Free Kick Taken",
    6: "Corner Taken",
    7: "Players Caught Offside",
    8: "Goal Disallowed",
    106: "Attacking Pass",
    107: "Throw-in",
    140: "Pass End X",
    141: "Pass End Y",
    155: "Chipped",
    156: "Lay-off",
    157: "Launch",
    168: "Flick-on",
    195: "Pull Back",
    196: "Switch of Play",
    210: "Assist",
    212: "Length",
    213: "Angle",
    218: "2nd Assist",
    219: "Players on Both Posts",
    220: "Player on Near Post",
    221: "Player on Far Post",
    222: "No Players on Posts",
    223: "In-swinger",
    224: "Out-swinger",
    225: "Straight",
    236: "Blocked Pass",
    238: "Fair Play",
    240: "GK Start",
    241: "Indirect",
    266: "Put Through",
    278: "Tap",
    279: "Kick Off",

    # --- Shot / Goal qualifiers (body part) ---
    15: "Head",
    20: "Right Footed",
    21: "Other Body Part",
    72: "Left Footed",

    # --- Shot / Goal qualifiers (situation) ---
    22: "Regular Play",
    23: "Fast Break",
    24: "Set Piece",
    25: "From Corner",
    26: "Free Kick",
    96: "Corner Situation",
    97: "Direct Free",
    112: "Scramble",
    160: "Throw-in Set Piece",
    9: "Penalty",
    28: "Own Goal",

    # --- Shot / Goal qualifiers (style) ---
    108: "Volley",
    109: "Overhead",
    110: "Half Volley",
    111: "Diving Header",
    113: "Strong",
    114: "Weak",
    115: "Rising",
    116: "Dipping",
    117: "Lob",
    118: "One Bounce",
    119: "Few Bounces",
    120: "Swerve Left",
    121: "Swerve Right",
    122: "Swerve Moving",

    # --- Shot / Goal qualifiers (assist) ---
    29: "Assisted",
    55: "Related Event ID",
    154: "Intentional Assist",
    214: "Big Chance",
    215: "Individual Play",
    216: "2nd Related Event ID",
    217: "2nd Assisted",
    228: "Own Shot Blocked",
    230: "GK X Coordinate",
    231: "GK Y Coordinate",
    233: "Opposite Related Event ID",
    254: "Follows a Dribble",
    261: "1 on 1 Chip",
    262: "Back Heel",
    263: "Direct Corner",
    280: "Fantasy Assist Type",
    281: "Fantasy Assisted By",
    282: "Fantasy Assist Team",
    284: "Duel",

    # --- Shot / Goal qualifiers (deflection/keeper) ---
    133: "Deflection",
    136: "Keeper Touched",
    137: "Keeper Saved",
    138: "Hit Woodwork",
    152: "Direct",
    153: "Not Past Goal Line",

    # --- Shot zone (pitch) ---
    16: "Small Box-Centre",
    17: "Box-Centre",
    18: "Out of Box-Centre",
    19: "35+ Centre",
    60: "Small Box-Right",
    61: "Small Box-Left",
    62: "Box-Deep Right",
    63: "Box-Right",
    64: "Box-Left",
    65: "Box-Deep Left",
    66: "Out of Box-Deep Right",
    67: "Out of Box-Right",
    68: "Out of Box-Left",
    69: "Out of Box-Deep Left",
    70: "35+ Right",
    71: "35+ Left",

    # --- Shot zone (goalmouth) ---
    73: "Left",
    74: "High",
    75: "Right",
    76: "Low Left",
    77: "High Left",
    78: "Low Centre",
    79: "High Centre",
    80: "Low Right",
    81: "High Right",
    82: "Blocked",
    83: "Close Left",
    84: "Close Right",
    85: "Close High",
    86: "Close Left and High",
    87: "Close Right and High",
    100: "Six Yard Blocked",
    101: "Saved Off Line",
    102: "Goal Mouth Y",
    103: "Goal Mouth Z",
    134: "Far Wide Left",
    135: "Far Wide Right",
    146: "Blocked X Coordinate",
    147: "Blocked Y Coordinate",
    276: "Out on Sideline",

    # --- Foul / Card qualifiers ---
    10: "Handball",
    11: "6-Seconds Violation",
    12: "Dangerous Play",
    13: "Foul",
    31: "Yellow Card",
    32: "Second Yellow",
    33: "Red Card",
    34: "Referee Abuse",
    35: "Argument",
    36: "Fight",
    37: "Time Wasting",
    38: "Excessive Celebration",
    39: "Crowd Interaction",
    40: "Other Reason",
    95: "Back Pass",
    132: "Dive",
    158: "Persistent Infringement",
    159: "Foul and Abusive Language",
    161: "Encroachment",
    162: "Leaving Field",
    163: "Entering Field",
    164: "Spitting",
    165: "Professional Foul",
    166: "Handling on the Line",
    171: "Rescinded Card",
    172: "No Impact on Timing",
    184: "Dissent",
    191: "Off the Ball Foul",
    192: "Block by Hand",
    242: "Obstruction",
    243: "Unsporting Behaviour",
    244: "Not Retreating",
    245: "Serious Foul",
    264: "Aerial Foul",
    265: "Attempted Tackle",
    289: "Denied Goal-Scoring Opp",

    # --- Goalkeeper qualifiers ---
    88: "High Claim",
    89: "1 on 1",
    90: "Deflected Save",
    91: "Dive and Deflect",
    92: "Catch",
    93: "Dive and Catch",
    94: "Def Block",
    123: "Keeper Throw",
    124: "Goal Kick",
    128: "Punch",
    139: "Own Player",
    173: "Parried Safe",
    174: "Parried Danger",
    175: "Fingertip",
    176: "Caught",
    177: "Collected",
    178: "Standing",
    179: "Diving",
    180: "Stooping",
    181: "Reaching",
    182: "Hands",
    183: "Feet",
    186: "Scored",
    187: "Saved",
    188: "Missed",
    190: "From Shot Off Target",
    198: "GK Hoof",
    199: "GK Kick from Hands",
    237: "Low",
    267: "Right Arm",
    268: "Left Arm",
    269: "Both Arms",
    270: "Right Leg",
    271: "Left Leg",
    272: "Both Legs",
    273: "Hit Right Post",
    274: "Hit Left Post",
    275: "Hit Bar",
    287: "Over-arm",
    232: "Unchallenged",

    # --- Defensive qualifiers ---
    14: "Last Line",
    167: "Out of Play",
    169: "Leading to Attempt",
    170: "Leading to Goal",
    185: "Blocked Cross",
    239: "By Wall",
    285: "Defensive",
    286: "Offensive",
    291: "Other Ball Contact Type",

    # --- Team set up / Formation qualifiers ---
    30: "Involved",
    41: "Injury",
    42: "Tactical",
    44: "Player Position",
    59: "Jersey Number",
    130: "Team Formation",
    131: "Team Player Formation",
    145: "Formation Slot",
    194: "Captain",
    197: "Team Kit",
    283: "Coach ID",
    290: "Coach Types",

    # --- Official qualifiers ---
    50: "Official Position",
    51: "Official ID",
    200: "Referee Stop",
    201: "Referee Delay",
    208: "Referee Injury",

    # --- Match condition qualifiers ---
    45: "Temperature",
    46: "Conditions",
    47: "Field Pitch",
    48: "Lightings",
    49: "Attendance Figure",
    53: "Injured Player ID",
    54: "End Cause",
    56: "Zone",
    57: "End Type",
    127: "Direction of Play",
    144: "Deleted Event Type",
    189: "Player Not Visible",
    202: "Weather Problem",
    203: "Crowd Trouble",
    204: "Fire",
    205: "Object Thrown on Pitch",
    206: "Spectator on Pitch",
    207: "Awaiting Officials Decision",
    209: "Game End",
    211: "Overrun",
    226: "Suspended",
    227: "Resume",
    229: "Post-match Complete",
    234: "Home Team Possession",
    235: "Away Team Possession",
    246: "Drinks Break",
    247: "Offside",
    255: "Open Roof",
    256: "Air Humidity",
    257: "Air Pressure",
    258: "Sold Out",
    259: "Celsius Degrees",
    260: "Floodlight",
    277: "Minutes",
    288: "Out of Play Secs",

    # --- Temp qualifiers ---
    249: "Temp_ShotOn",
    250: "Temp_Blocked",
    251: "Temp_Post",
    252: "Temp_Missed",
    253: "Temp_MissNotPassedGoalLine",

    # --- Advanced metrics (newer Opta feeds) ---
    148: "Shot Xg",
    149: "xG Carry",
    150: "Post Match xG",
    178: "xT",
    292: "Shot Classification",
    293: "Body Part",
}

# ============================================================================
# PERIOD MAPPINGS
# ============================================================================
PERIODS = {
    1: "First Half",
    2: "Second Half",
    3: "Extra Time First Half",
    4: "Extra Time Second Half",
    5: "Penalty Shootout",
    14: "Pre Match",
    16: "Post Match",
}

# ============================================================================
# OUTCOME MAPPINGS
# ============================================================================
OUTCOMES = {
    0: "Unsuccessful",
    1: "Successful",
}


def map_event(event: dict) -> dict:
    """
    Takes a raw Opta event dict and enriches it with human-readable names.
    Returns an ordered, clean event dict with mapped names next to their IDs.
    """
    # Build output in a clean order: IDs paired with their mapped names
    mapped = {}

    # Core identifiers
    if "id" in event:
        mapped["id"] = event["id"]
    if "eventId" in event:
        mapped["eventId"] = event["eventId"]

    # Type
    if "typeId" in event:
        mapped["typeId"] = event["typeId"]
        mapped["typeName"] = EVENT_TYPES.get(int(event["typeId"]), f"Unknown ({event['typeId']})")

    # Period
    if "periodId" in event:
        mapped["periodId"] = event["periodId"]
        mapped["periodName"] = PERIODS.get(int(event["periodId"]), f"Unknown ({event['periodId']})")

    # Time
    for key in ["timeMin", "timeSec"]:
        if key in event:
            mapped[key] = event[key]

    # Team
    if "contestantId" in event:
        mapped["contestantId"] = event["contestantId"]
    # teamName will be added later by the caller

    # Player
    if "playerId" in event:
        mapped["playerId"] = event["playerId"]
    if "playerName" in event:
        mapped["playerName"] = event["playerName"]

    # Outcome
    if "outcome" in event:
        mapped["outcome"] = event["outcome"]
        mapped["outcomeName"] = OUTCOMES.get(int(event["outcome"]), f"Unknown ({event['outcome']})")

    # Coordinates
    if "x" in event:
        mapped["x"] = event["x"]
    if "y" in event:
        mapped["y"] = event["y"]

    # Timestamps
    if "timeStamp" in event:
        mapped["timeStamp"] = event["timeStamp"]
    if "lastModified" in event:
        mapped["lastModified"] = event["lastModified"]

    # Qualifiers — mapped only, no raw "qualifier" key
    raw_qualifiers = event.get("qualifier", event.get("qualifiers", []))
    if isinstance(raw_qualifiers, list) and raw_qualifiers:
        mapped_qualifiers = []
        for q in raw_qualifiers:
            mq = {}
            if "qualifierId" in q:
                mq["qualifierId"] = q["qualifierId"]
                mq["qualifierName"] = QUALIFIERS.get(int(q["qualifierId"]), f"Unknown ({q['qualifierId']})")
            if "value" in q:
                mq["value"] = q["value"]
            mapped_qualifiers.append(mq)
        mapped["qualifiers"] = mapped_qualifiers

    # Preserve any extra fields not explicitly handled above
    handled_keys = {
        "id", "eventId", "typeId", "periodId", "timeMin", "timeSec",
        "contestantId", "playerId", "playerName", "outcome", "x", "y",
        "timeStamp", "lastModified", "qualifier", "qualifiers",
        "typeName", "periodName", "outcomeName", "teamName",
    }
    for key, value in event.items():
        if key not in handled_keys:
            mapped[key] = value

    return mapped


def map_all_events(events: list) -> list:
    """Map a list of raw Opta events to enriched events."""
    return [map_event(e) for e in events]
