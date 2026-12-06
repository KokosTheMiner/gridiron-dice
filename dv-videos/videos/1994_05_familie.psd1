@{
    Quelle      = 'K:\Rohschnitt\1994\1994_05 Sommer Fuchsienaussstellung mit Fam Kaufmann.avi'
    Ziel        = 'D:\DV-Videos fertig\1994\1994_05 Sommer Fuchsienausstellung mit Fam Kaufmann (Familienfassung).mp4'
    Jahr        = '1994'
    Zeit        = 'Sommer 1994'
    Titel       = 'Fuchsienausstellung'
    Untertitel  = 'mit Familie Kaufmann'
    # Intro: kurze Gesichter-Montage (Startsekunde im Film, je 1,2 s)
    IntroGesichter = @(7.4, 115.0, 338.5, 252.5, 151.0, 226.0)
    AbspannBild = 362
    CoverBild   = 116.5
    # Schnittliste: Start, Ende (Sekunden im Film), Ton, Uebergang INS Stueck, [Tempo]
    #   Ton: 'ton' = Originalton voll (Musik leiser), 'musik' = Musik vorne, Originalton leise
    #   Uebergang: cut, fade, slideleft, slideright, circleopen, wipeleft, zoomin, smoothleft, dissolve, radial
    Schnitte = @(
        ,@(0.5,   8.8,  'musik', 'fade')        # junger Mann im Garten, laechelt
        ,@(16.0,  20.5, 'musik', 'cut')         # Mann mit Kamera im Gedraenge
        ,@(24.0,  26.0, 'musik', 'slideleft')   # gelbe Blueten (kurz)
        ,@(52.0,  57.0, 'musik', 'slideleft')   # der Fotograf in der Hocke
        ,@(66.5,  69.0, 'musik', 'circleopen')  # Fuchsien (kurz)
        ,@(86.0,  88.0, 'musik', 'cut')         # blaue Blueten (kurz)
        ,@(108.0, 111.0,'musik', 'wipeleft')    # Dame mit Handtasche
        ,@(112.0, 120.5,'ton',   'cut')         # Paerchen posiert
        ,@(122.0, 128.5,'ton',   'zoomin')      # Damen vor der Schul-Wand
        ,@(130.0, 134.5,'ton',   'cut')         # Maedchen mit Haarband
        ,@(150.0, 156.0,'ton',   'fade')        # Dame lacht in die Kamera
        ,@(202.0, 205.0,'musik', 'slideright')  # Kakteen (kurz)
        ,@(224.0, 231.5,'ton',   'smoothleft')  # Dame mit Sonnenbrille erzaehlt
        ,@(238.0, 247.0,'ton',   'cut')         # Rast auf der Parkbank
        ,@(250.0, 259.5,'ton',   'cut')         # junger Mann grinst
        ,@(260.0, 270.0,'musik', 'cut', 2.0)    # Kamera faehrt runter bis zu den Socken (doppelt schnell)
        ,@(276.0, 285.0,'ton',   'fade')        # Bankrunde
        ,@(288.0, 293.0,'ton',   'cut')         # Damen stehen und lachen
        ,@(311.0, 318.0,'ton',   'radial')      # Einsteigen in die Bummelbahn
        ,@(320.0, 333.0,'ton',   'cut')         # Fahrt mit der Bummelbahn
        ,@(336.0, 348.5,'ton',   'cut')         # lachender Mann ganz nah
        ,@(356.0, 372.0,'ton',   'dissolve')    # alle zusammen in der Bahn
    )
}
