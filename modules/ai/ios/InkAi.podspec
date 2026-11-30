require 'json'

# Firebase iOS SDK 13.x is distributed via Swift Package Manager only (CocoaPods trunk stops at 12.9.0).
# Reuse @react-native-firebase/app's helper so FirebaseAI resolves from the same SPM package/version
# as the rest of Firebase in the app (sdkVersions.ios.firebase).
rnfb_app = File.dirname(`node --print "require.resolve('@react-native-firebase/app/package.json', { paths: ['#{__dir__}'] })"`.strip)
require File.join(rnfb_app, 'firebase_spm')
firebase_sdk_version = JSON.parse(File.read(File.join(rnfb_app, 'package.json')))['sdkVersions']['ios']['firebase']

# Expo's precompiled-modules pre-install downgrades React-dependent pods (including InkAi) to static libraries.
# A static InkAi absorbs Firebase SPM objects (AppCheckCore) without their GoogleUtilities deps and the app link fails.
# Mirror @react-native-firebase's restore hook: put InkAi back to a dynamic framework right before the Pods
# project is generated, only on Expo's prebuilt + dynamic-frameworks path.
unless Pod::Installer.private_method_defined?(:inkai_generate_pods_project_original) ||
       Pod::Installer.method_defined?(:inkai_generate_pods_project_original)
  Pod::Installer.class_eval do
    alias_method :inkai_generate_pods_project_original, :generate_pods_project

    define_method(:generate_pods_project) do |*args, &blk|
      if defined?(Expo::PrecompiledModules) && Expo::PrecompiledModules.enabled? &&
         Expo::PrecompiledModules.linkage(self) == :dynamic
        pod_targets.select { |t| t.name == 'InkAi' && t.build_type == Pod::BuildType.static_library }.each do |t|
          dynamic = Pod::BuildType.dynamic_framework
          t.define_singleton_method(:build_type) { dynamic }
          Pod::UI.puts '[InkAi] Restored dynamic framework linkage after Expo prebuilt downgrade'
        end
      end
      inkai_generate_pods_project_original(*args, &blk)
    end
  end
end

Pod::Spec.new do |s|
  s.name           = 'InkAi'
  s.version        = '0.1.0'
  s.summary        = 'InkPager on-device-first AI: Apple Foundation Models with Firebase AI Logic cloud fallback'
  s.homepage       = 'https://github.com/decionis/inkpager'
  s.license        = { :type => 'UNLICENSED' }
  s.author         = 'InkPager'
  s.platforms      = { :ios => '26.0' }
  s.source         = { :git => '' }
  s.swift_version  = '6.0'
  s.dependency 'ExpoModulesCore'
  s.weak_frameworks = 'FoundationModels'
  s.source_files   = '*.swift'
  firebase_dependency(s, firebase_sdk_version, ['FirebaseAILogic'], 'FirebaseAILogic')
  # FirebaseAILogic pulls in AppCheckCore, which needs GoogleUtilities' GULUserDefaults at link time. Declare it explicitly
  # (same approach @react-native-firebase uses for GULNetwork/GULReachability/GULMethodSwizzler).
  if defined?(spm_dependency)
    spm_dependency(s,
                   url: 'https://github.com/google/GoogleUtilities.git',
                   requirement: { kind: 'upToNextMajorVersion', minimumVersion: '8.1.3' },
                   products: %w[GULUserDefaults])
  end
  # Swift package modules (incl. transitive FirebaseCoreInternal) are emitted into the shared configuration
  # products directory, not this pod's target-scoped BUILT_PRODUCTS_DIR (same fix as @react-native-firebase).
  # During archive, FirebaseCoreInternal is a framework at the root of that directory.
  products = '${BUILD_DIR}/${CONFIGURATION}${EFFECTIVE_PLATFORM_NAME}'
  s.pod_target_xcconfig = {
    'SWIFT_INCLUDE_PATHS' => "$(inherited) \"#{products}\"",
    'FRAMEWORK_SEARCH_PATHS' => "$(inherited) \"#{products}/PackageFrameworks\" \"#{products}\"",
    'SWIFT_ENABLE_EXPLICIT_MODULES' => 'NO',
  }
end
