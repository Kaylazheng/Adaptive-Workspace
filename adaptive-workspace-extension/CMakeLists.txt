cmake_minimum_required(VERSION 3.16)
project(adaptive_workspace LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(NOT CMAKE_BUILD_TYPE)
  set(CMAKE_BUILD_TYPE Release)
endif()

# The simulator: interactive mode, --demo and --evaluate
add_executable(workspace src/main.cpp)
target_include_directories(workspace PRIVATE src)

# Behavioural tests
add_executable(workspace_tests tests/tests.cpp)
target_include_directories(workspace_tests PRIVATE src)

enable_testing()
add_test(NAME workspace_tests COMMAND workspace_tests)
add_test(NAME demo COMMAND workspace --demo)
add_test(NAME evaluation COMMAND workspace --evaluate)
