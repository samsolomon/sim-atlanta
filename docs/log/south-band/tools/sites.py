"""The risk sites and landmarks the plan names, with their City cameras (x, z, bearing, tilt, distance).

Cameras are unverified: City clamps its view to today's board, south edge z = 1100. Bank cameras
look uphill at the face (structures.py `uphillBearing`).
"""
ROAD = [
    ('R1', 'MARTA South Line viaduct over I-20', -790, 1170, 45, 60, 300),
    ('R2', 'West ramps across the z 1100 seam', -150, 1110, 0, 55, 350),
    ('R3', 'I-20 ramp ends over the Connector', -20, 1260, 0, 58, 380),
    ('R4', 'Fulton Street bridge over two ramps', -40, 1332, 25, 62, 220),
    ('R5', 'Capitol Avenue over I-20 (seam)', 354, 1110, 70, 62, 220),
    ('R6', 'Hill Street over I-20', 1134, 1170, 75, 62, 180),
    ('R7', 'Cherokee Avenue over I-20', 1685, 1167, 285, 62, 180),
    ('R8', 'Abernathy Blvd under five Connector decks', -150, 1895, 85, 65, 260),
    ('R9', 'Pryor Road and walks over the Connector', -95, 2688, 320, 60, 280),
    ('R10', 'McDaniel Street level crossing, NS yard', -930, 2115, 20, 60, 180),
    ('R11', 'NS tracks through a building', -745, 2335, 40, 55, 220),
    ('R12', 'Service-road level crossing, NS yard', -569, 2594, 20, 60, 170),
]
BANK = [  # id, name, centre of the structures.py bank it names
    ('B1', 'Interchange bank, east side (seam)', (195, 1100)),
    ('B2', 'I-20 west-edge bank (seam)', (-947, 1107)),
    ('B3', 'Ramp bank south of Capitol interchange', (115, 1275)),
    ('B4', 'NS yard bank, McDaniel side', (-835, 2357)),
    ('B5', 'NS yard bank, lower', (-485, 2885)),
    ('B6', 'Connector east bank, z 1400-1790', (15, 1565)),
    ('B7', 'Connector bank by Abernathy', (40, 1835)),
    ('B8', 'Connector bank south of Abernathy', (35, 1970)),
    ('B9', 'Connector west bank, Pryor to edge', (-200, 2822)),
    ('B10', 'Connector east bank, south edge', (-110, 2850)),
    ('B11', 'I-20 north bank, east', (1675, 1140)),
    ('B12', 'I-20 south bank, east', (1602, 1205)),
]
LANDMARK = [
    ('L1', 'Center Parc Stadium', 194, 2031, 20, 58, 520),
    ('L2', 'Olympic cauldron tower', 325, 1363, 60, 68, 190),
    ('L3', 'GSU Convocation Center', 270, 1264, 45, 60, 250),
    ('L4', 'Georgia Avenue storefronts', 575, 1902, 0, 66, 190),
    ('L5', 'Home-run wall and GSU ballpark site', 200, 1545, 20, 55, 300),
    ('L6', 'Grant Mansion', 1360, 1483, 20, 62, 150),
]
