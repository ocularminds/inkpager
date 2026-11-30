Pod::Spec.new do |s|
  s.name           = 'InkWidget'
  s.version        = '0.1.0'
  s.summary        = 'InkPager widget snapshot bridge (App Group + WidgetKit reload)'
  s.homepage       = 'https://github.com/ocularminds/inkpager'
  s.license        = { :type => 'UNLICENSED' }
  s.author         = 'InkPager'
  s.platforms      = { :ios => '26.0' }
  s.source         = { :git => '' }
  s.swift_version  = '6.0'
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'WidgetKit'
  s.source_files   = '*.swift'
end
