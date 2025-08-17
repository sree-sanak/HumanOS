import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Users, Building2, Shield, Play, TrendingUp, Zap } from "lucide-react";
import { AuthButton } from "@/components/AuthButton";
import { useEffect, useState } from "react";

const Index = () => {
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);

  useEffect(() => {
    // Preload video
    setTimeout(() => setIsVideoLoaded(true), 1000);
  }, []);

  const features = [
    {
      icon: Users,
      title: "For Creators",
      description: "Submit human action videos and earn passive income through our quality verification system",
      cta: "Start Earning",
      link: "/creators",
      gradient: "bg-gradient-primary"
    },
    {
      icon: Building2,
      title: "For Companies",
      description: "Request custom action types and access our library of verified human movement data",
      cta: "Get Data",
      link: "/companies",
      gradient: "bg-gradient-secondary"
    },
    {
      icon: Shield,
      title: "Platform Admin",
      description: "Manage quality standards, resolve disputes, and monitor platform health",
      cta: "Admin Panel",
      link: "/admin",
      gradient: "bg-gradient-accent"
    }
  ];

  const stats = [
    { label: "Total Videos", value: "847", icon: Play },
    { label: "Active Creators", value: "234", icon: Users },
    { label: "Companies", value: "18", icon: Building2 },
    { label: "Total Rewards", value: "$12.4K", icon: TrendingUp },
  ];

  return (
    <>
      {/* Hero Section with Video Background */}
      <section className="relative overflow-hidden h-screen flex items-center justify-center">
        {/* YouTube Video Background */}
        <div className="absolute inset-0 w-full h-full -z-20">
          <div className="relative w-full h-full">
            {isVideoLoaded && (
              <iframe
                className="absolute top-1/2 left-1/2 w-[177.77777778vh] h-[56.25vw] min-h-full min-w-full transform -translate-x-1/2 -translate-y-1/2"
                src="https://www.youtube.com/embed/ZQ4Sqihq_kQ?autoplay=1&mute=1&loop=1&playlist=ZQ4Sqihq_kQ&controls=0&showinfo=0&rel=0&iv_load_policy=3&modestbranding=1&disablekb=1&fs=0&cc_load_policy=0&start=0&end=0"
                title="Background Video"
                frameBorder="0"
                allow="autoplay; encrypted-media"
                allowFullScreen
                style={{
                  pointerEvents: 'none',
                }}
              />
            )}
          </div>
          {/* Dark overlay for better text readability */}
          <div className="absolute inset-0 bg-black/60 backdrop-blur-[1px]" />
          {/* Gradient overlay for futuristic effect */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/40" />
          <div className="absolute inset-0 bg-gradient-to-r from-primary/20 via-transparent to-secondary/20" />
        </div>

        {/* Hero Content */}
        <div className="relative z-10 container mx-auto text-center space-y-8 px-6">
          <div className="space-y-6">
            <Badge className="px-6 py-3 text-sm bg-white/10 text-white border-white/20 backdrop-blur-md">
              <Zap className="h-4 w-4 mr-2" />
              Human Action Intelligence Platform
            </Badge>
            <h1 className="text-6xl md:text-8xl font-bold text-white leading-tight tracking-tight">
              <span className="block bg-gradient-to-r from-white via-blue-100 to-cyan-100 bg-clip-text text-transparent">
                HumanOS
              </span>
            </h1>
            <p className="text-xl md:text-2xl text-gray-200 max-w-4xl mx-auto font-light">
               Tokenizing human actions for the future of robotics
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-6 justify-center items-center pt-8">
            <Button variant="glow" size="lg" className="bg-white text-black hover:bg-gray-100 shadow-2xl" asChild>
              <Link to="/creators">
                Get Started <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
            <Button variant="ghost" size="lg" className="border-2 border-white/30 text-white hover:bg-white/10 backdrop-blur-md" asChild>
              <a href="#stats">
                Learn More
              </a>
            </Button>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 animate-bounce">
          <div className="w-6 h-10 border-2 border-white/50 rounded-full flex justify-center">
            <div className="w-1 h-3 bg-white/70 rounded-full mt-2 animate-pulse" />
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section id="stats" className="py-20 px-6 bg-gradient-to-b from-black to-gray-900">
        <div className="container mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat) => (
              <div key={stat.label} className="text-center space-y-3 group">
                <div className="flex items-center justify-center mb-4">
                  <div className="w-16 h-16 bg-gradient-to-br from-primary to-secondary rounded-full flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                    <stat.icon className="h-8 w-8 text-white" />
                  </div>
                </div>
                <div className="text-3xl md:text-4xl font-bold text-white">{stat.value}</div>
                <div className="text-sm text-gray-400 uppercase tracking-wider">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 px-6 bg-gradient-to-b from-gray-900 to-black">
        <div className="container mx-auto">
          <div className="text-center space-y-6 mb-20">
            <h2 className="text-4xl md:text-5xl font-bold text-white">
              Choose Your Path
            </h2>
            <p className="text-xl text-gray-300 max-w-3xl mx-auto">
              Whether you're creating content, requesting actions, or managing the platform,
              HumanOS provides the tools you need to advance robotics and AI research.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <Card key={feature.title} className="bg-white/5 border-white/10 backdrop-blur-md hover:bg-white/10 transition-all duration-300 group hover:scale-105">
                <CardHeader className="pb-6">
                  <div className={`w-16 h-16 rounded-xl ${feature.gradient} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300`}>
                    <feature.icon className="h-8 w-8 text-white" />
                  </div>
                  <CardTitle className="text-2xl text-white group-hover:text-primary transition-colors">
                    {feature.title}
                  </CardTitle>
                  <CardDescription className="text-gray-300 text-base leading-relaxed">
                    {feature.description}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button
                    variant="ghost"
                    asChild
                    className="w-full text-white border-white/20 hover:bg-white/10 hover:border-white/40 transition-all duration-300"
                  >
                    <Link to={feature.link}>
                      {feature.cta} <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-24 px-6 bg-gradient-to-b from-black via-gray-900 to-black relative overflow-hidden">
        {/* Background pattern */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-secondary rounded-full blur-3xl animate-pulse" />
        </div>

        <div className="container mx-auto relative z-10">
          <div className="text-center space-y-6 mb-20">
            <h2 className="text-4xl md:text-5xl font-bold text-white">
              How It Works
            </h2>
            <p className="text-xl text-gray-300 max-w-3xl mx-auto">
              A simple three-step process that connects human creativity with robotics research
              through community-verified quality control
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-12">
            <div className="text-center space-y-6 group">
              <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto text-3xl font-bold text-white shadow-2xl group-hover:scale-110 transition-transform duration-300">
                1
              </div>
              <h3 className="text-2xl font-bold text-white">Companies Request</h3>
              <p className="text-gray-300 text-lg leading-relaxed">
                Companies fund action types and create reward pools for specific human actions,
                building the foundation for robotics training data
              </p>
            </div>

            <div className="text-center space-y-6 group">
              <div className="w-20 h-20 bg-gradient-to-br from-green-500 to-cyan-600 rounded-full flex items-center justify-center mx-auto text-3xl font-bold text-white shadow-2xl group-hover:scale-110 transition-transform duration-300">
                2
              </div>
              <h3 className="text-2xl font-bold text-white">Creators Submit</h3>
              <p className="text-gray-300 text-lg leading-relaxed">
                Creators submit videos performing the requested actions,
                contributing to a growing library of human movement data
              </p>
            </div>

            <div className="text-center space-y-6 group">
              <div className="w-20 h-20 bg-gradient-to-br from-orange-500 to-pink-600 rounded-full flex items-center justify-center mx-auto text-3xl font-bold text-white shadow-2xl group-hover:scale-110 transition-transform duration-300">
                3
              </div>
              <h3 className="text-2xl font-bold text-white">Community Verifies</h3>
              <p className="text-gray-300 text-lg leading-relaxed">
                Quality control system ensures accuracy while creators earn passive income for verified content,
                maintaining trust and value in the ecosystem
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

export default Index;
